import type {
  Account,
  AccountFeatures,
  BankId,
  Transaction,
} from './types';

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function isOffHoursIST(timestampMin: number): boolean {
  const minuteOfDay = ((timestampMin % 1440) + 1440) % 1440;
  // 22:00 (1320) to 06:00 (360) IST
  return minuteOfDay >= 1320 || minuteOfDay < 360;
}

/**
 * Finds simple directed cycles of length 2..5 passing through each node
 * using bounded DFS. Fast and exact on our graph scale.
 */
function countNodeCycles(
  adj: Map<string, Set<string>>,
  nodeIds: string[]
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of nodeIds) counts.set(id, 0);

  const seenCanonical = new Set<string>();

  for (const start of nodeIds) {
    const stack: { node: string; path: string[] }[] = [{ node: start, path: [start] }];
    while (stack.length > 0) {
      const { node, path } = stack.pop()!;
      const neighbors = adj.get(node);
      if (!neighbors) continue;
      for (const next of neighbors) {
        if (next === start && path.length >= 2) {
          // Canonicalize cycle rotation to avoid double-counting
          const minIdx = path.reduce((bi, cur, idx, arr) => (cur < arr[bi] ? idx : bi), 0);
          const rotated = [...path.slice(minIdx), ...path.slice(0, minIdx)].join('->');
          if (!seenCanonical.has(rotated)) {
            seenCanonical.add(rotated);
            for (const member of path) {
              counts.set(member, (counts.get(member) ?? 0) + 1);
            }
          }
        } else if (
          path.length < 5 &&
          !path.includes(next) &&
          next > start // Symmetry breaking keeps DFS super fast
        ) {
          stack.push({ node: next, path: [...path, next] });
        }
      }
    }
  }
  return counts;
}

export function extractGraphFeatures(
  accounts: Account[],
  transactions: Transaction[]
): {
  features: Map<string, AccountFeatures>;
  edgeDwellMap: Map<string, number>;
} {
  const accountMap = new Map<string, Account>();
  for (const a of accounts) accountMap.set(a.id, a);

  const inTx = new Map<string, Transaction[]>();
  const outTx = new Map<string, Transaction[]>();
  const adj = new Map<string, Set<string>>();
  const undirected = new Map<string, Set<string>>();

  for (const a of accounts) {
    inTx.set(a.id, []);
    outTx.set(a.id, []);
    adj.set(a.id, new Set());
    undirected.set(a.id, new Set());
  }

  for (const tx of transactions) {
    inTx.get(tx.to)?.push(tx);
    outTx.get(tx.from)?.push(tx);
    adj.get(tx.from)?.add(tx.to);
    undirected.get(tx.from)?.add(tx.to);
    undirected.get(tx.to)?.add(tx.from);
  }

  // Compute dwell time per outgoing transaction (minutes since last incoming credit)
  const edgeDwellMap = new Map<string, number>();
  const accountDwells = new Map<string, number[]>();

  for (const a of accounts) {
    const ins = [...(inTx.get(a.id) ?? [])].sort((x, y) => x.timestampMin - y.timestampMin);
    const outs = [...(outTx.get(a.id) ?? [])].sort((x, y) => x.timestampMin - y.timestampMin);
    const dwells: number[] = [];

    for (const o of outs) {
      // Find latest incoming credit strictly before or equal to outgoing timestamp
      let latestIn: Transaction | null = null;
      for (let i = ins.length - 1; i >= 0; i--) {
        if (ins[i].timestampMin <= o.timestampMin) {
          latestIn = ins[i];
          break;
        }
      }
      if (latestIn) {
        const dt = Math.max(0.5, o.timestampMin - latestIn.timestampMin);
        dwells.push(dt);
        edgeDwellMap.set(o.id, dt);
      }
    }
    accountDwells.set(a.id, dwells);
  }

  // Simple directed cycles (2..5 hops)
  const cycleCounts = countNodeCycles(
    adj,
    accounts.map((a) => a.id)
  );

  const features = new Map<string, AccountFeatures>();

  for (const a of accounts) {
    const ins = inTx.get(a.id) ?? [];
    const outs = outTx.get(a.id) ?? [];
    const all = [...ins, ...outs];

    const totalInflow = ins.reduce((s, t) => s + t.amount, 0);
    const totalOutflow = outs.reduce((s, t) => s + t.amount, 0);
    const maxFlow = Math.max(totalInflow, totalOutflow, 1);
    const minFlow = Math.min(totalInflow, totalOutflow);
    const passThroughRatio = ins.length > 0 && outs.length > 0 ? minFlow / maxFlow : 0;

    // 2-hop cross-bank reach
    const reachedBanks = new Set<BankId>([a.bankId]);
    const h1 = undirected.get(a.id) ?? new Set<string>();
    for (const n1 of h1) {
      const acc1 = accountMap.get(n1);
      if (acc1) reachedBanks.add(acc1.bankId);
      const h2 = undirected.get(n1) ?? new Set<string>();
      for (const n2 of h2) {
        const acc2 = accountMap.get(n2);
        if (acc2) reachedBanks.add(acc2.bankId);
      }
    }

    const directCrossBankTxns = all.filter((t) => {
      const otherId = t.from === a.id ? t.to : t.from;
      const other = accountMap.get(otherId);
      return other && other.bankId !== a.bankId;
    }).length;

    // Structuring ratio: sub-₹1L chunks clustered in ₹45k..₹99.5k band
    const subLakhOut = outs.filter((t) => t.amount >= 45000 && t.amount <= 99500).length;
    const subLakhIn = ins.filter((t) => t.amount >= 45000 && t.amount <= 99500).length;
    const structuringPool = [...outs, ...ins].filter((t) => t.amount >= 15000).length;
    const structuringRatio =
      structuringPool > 0 ? (subLakhOut + subLakhIn) / structuringPool : 0;

    // Repeat counterparty ratio (distinguishes loyal retail customers vs. one-shot mule funnels!)
    const partnerCounts = new Map<string, number>();
    const inPartners = new Set<string>();
    const outPartners = new Set<string>();
    for (const t of ins) {
      inPartners.add(t.from);
      partnerCounts.set(t.from, (partnerCounts.get(t.from) ?? 0) + 1);
    }
    for (const t of outs) {
      outPartners.add(t.to);
      partnerCounts.set(t.to, (partnerCounts.get(t.to) ?? 0) + 1);
    }
    let repeatTxCount = 0;
    for (const c of partnerCounts.values()) {
      if (c >= 2) repeatTxCount += c;
    }
    const repeatCounterpartyRatio = all.length > 0 ? repeatTxCount / all.length : 0;

    const offHoursRatio =
      all.length > 0
        ? all.filter((t) => isOffHoursIST(t.timestampMin)).length / all.length
        : 0;

    const avgObservedDaily = (totalInflow + totalOutflow * 0.3) / 2; // 48h window
    const burstSpikeRatio =
      a.historicalAvgDailyInflow > 0 ? avgObservedDaily / a.historicalAvgDailyInflow : 1;

    // Max distinct outgoing recipients within any 60-minute window
    const outsSorted = [...outs].sort((x, y) => x.timestampMin - y.timestampMin);
    let fanOutVelocity = 0;
    for (let i = 0; i < outsSorted.length; i++) {
      const seen = new Set<string>();
      for (let j = i; j < outsSorted.length && outsSorted[j].timestampMin - outsSorted[i].timestampMin <= 60; j++) {
        seen.add(outsSorted[j].to);
      }
      if (seen.size > fanOutVelocity) fanOutVelocity = seen.size;
    }

    const hasCashoutLink =
      a.role === 'cashout' ||
      outs.some((t) => t.channel === 'ATM_EXIT' || accountMap.get(t.to)?.role === 'cashout');

    features.set(a.id, {
      txInCount: ins.length,
      txOutCount: outs.length,
      totalInflow,
      totalOutflow,
      passThroughRatio,
      medianDwellMinutes: median(accountDwells.get(a.id) ?? []),
      crossBankReach: reachedBanks.size,
      directCrossBankTxns,
      cycleCount: cycleCounts.get(a.id) ?? 0,
      structuringRatio,
      repeatCounterpartyRatio,
      uniqueInPartners: inPartners.size,
      uniqueOutPartners: outPartners.size,
      offHoursRatio,
      burstSpikeRatio,
      fanOutVelocity,
      hasCashoutLink,
    });
  }

  return { features, edgeDwellMap };
}
