import type {
  Account,
  AccountFeatures,
  AccountScore,
  AnalysisResult,
  BankId,
  ConfusionCounts,
  Dataset,
  DetectedCluster,
  FreezeSimulation,
  ReasonFactor,
  ThresholdCurvePoint,
  Transaction,
  VisibilityMode,
} from './types';
import { extractGraphFeatures } from './features';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function filterTransactionsForVisibility(
  accounts: Account[],
  transactions: Transaction[],
  visibilityMode: VisibilityMode,
  siloBankId: BankId
): Transaction[] {
  if (visibilityMode === 'consortium') return transactions;
  const bankOf = new Map<string, BankId>();
  for (const a of accounts) bankOf.set(a.id, a.bankId);
  // In real-world Siloed mode, a bank only sees legs touching its own accounts!
  return transactions.filter(
    (tx) => bankOf.get(tx.from) === siloBankId || bankOf.get(tx.to) === siloBankId
  );
}

function computeSingleScore(
  acc: Account,
  f: AccountFeatures,
  visibilityMode: VisibilityMode
): { score: number; reasons: ReasonFactor[] } {
  const reasons: ReasonFactor[] = [];
  let raw = 6; // Low baseline prior

  // --- RISK SIGNALS (Positive Contributions) ---

  // 1. Rapid Dwell / Velocity (golden-hour pass-through indicator)
  if (f.medianDwellMinutes !== null && f.txInCount > 0 && f.txOutCount > 0) {
    if (f.medianDwellMinutes <= 15) {
      raw += 26;
      reasons.push({
        code: 'RAPID_DWELL',
        label: 'Rapid fund dwell',
        detail: `Median hold ${f.medianDwellMinutes.toFixed(1)}m before draining`,
        delta: 26,
        kind: 'risk',
      });
    } else if (f.medianDwellMinutes <= 45) {
      raw += 15;
      reasons.push({
        code: 'FAST_DWELL',
        label: 'Short fund dwell',
        detail: `Median hold ${f.medianDwellMinutes.toFixed(0)}m`,
        delta: 15,
        kind: 'risk',
      });
    }
  }

  // 2. Pass-Through Symmetry (funds leave almost 1:1 with inflow)
  if (f.passThroughRatio >= 0.85 && f.totalInflow >= 40000) {
    raw += 18;
    reasons.push({
      code: 'PASS_THROUGH',
      label: 'High pass-through ratio',
      detail: `${Math.round(f.passThroughRatio * 100)}% of inflow forwarded`,
      delta: 18,
      kind: 'risk',
    });
  } else if (f.passThroughRatio >= 0.65 && f.totalInflow >= 60000) {
    raw += 9;
    reasons.push({
      code: 'MOD_PASS_THROUGH',
      label: 'Elevated pass-through',
      detail: `${Math.round(f.passThroughRatio * 100)}% of inflow forwarded`,
      delta: 9,
      kind: 'risk',
    });
  }

  // 3. Cross-Bank Hopping (only strongly visible in Consortium mode!)
  if (visibilityMode === 'consortium') {
    if (f.crossBankReach >= 4 && f.directCrossBankTxns >= 2) {
      raw += 18;
      reasons.push({
        code: 'XBANK_SPRAWL',
        label: 'Multi-bank hop sprawl',
        detail: `Connected across ${f.crossBankReach} banks in 2 hops`,
        delta: 18,
        kind: 'risk',
      });
    } else if (f.crossBankReach >= 3 && f.directCrossBankTxns >= 2 && f.medianDwellMinutes !== null && f.medianDwellMinutes < 60) {
      raw += 10;
      reasons.push({
        code: 'XBANK_RELAY',
        label: 'Cross-bank relay',
        detail: `Spans ${f.crossBankReach} banks rapidly`,
        delta: 10,
        kind: 'risk',
      });
    }
  }

  // 4. Directed Cycle / Wash Loop Participation
  if (f.cycleCount >= 1) {
    const d = Math.min(28, 20 + (f.cycleCount - 1) * 4);
    raw += d;
    reasons.push({
      code: 'WASH_CYCLE',
      label: 'Circular wash cycle',
      detail: `Participates in ${f.cycleCount} closed transfer loop${f.cycleCount > 1 ? 's' : ''}`,
      delta: d,
      kind: 'risk',
    });
  }

  // 5. Sub-₹1L Structuring / Smurfing
  if (f.structuringRatio >= 0.6 && f.txInCount + f.txOutCount >= 2 && (f.totalInflow + f.totalOutflow) >= 120000) {
    const d = 22;
    raw += d;
    reasons.push({
      code: 'STRUCTURING',
      label: 'Sub-₹1L structuring',
      detail: `${Math.round(f.structuringRatio * 100)}% of transfers clustered ₹45k–₹99.5k`,
      delta: d,
      kind: 'risk',
    });
  }

  // 6. Dormant-to-Active Velocity Spike
  if (f.burstSpikeRatio >= 18) {
    raw += 18;
    reasons.push({
      code: 'SPIKE_BURST',
      label: 'Dormant-to-active spike',
      detail: `${f.burstSpikeRatio.toFixed(0)}× historical daily inflow`,
      delta: 18,
      kind: 'risk',
    });
  } else if (f.burstSpikeRatio >= 8 && acc.accountAgeDays < 60) {
    raw += 12;
    reasons.push({
      code: 'NEW_ACC_BURST',
      label: 'New account burst',
      detail: `${acc.accountAgeDays}d old account surging ${f.burstSpikeRatio.toFixed(0)}× baseline`,
      delta: 12,
      kind: 'risk',
    });
  }

  // 7. Account Age & Cash-Out Proximity
  if (acc.accountAgeDays <= 45 && (f.totalInflow >= 40000 || f.totalOutflow >= 40000)) {
    raw += 12;
    reasons.push({
      code: 'YOUNG_MULE',
      label: 'Fresh account age',
      detail: `Opened ${acc.accountAgeDays} days ago`,
      delta: 12,
      kind: 'risk',
    });
  }
  if (f.hasCashoutLink && (f.totalInflow >= 80000 || f.totalOutflow >= 80000)) {
    raw += 14;
    reasons.push({
      code: 'CASHOUT_EXIT',
      label: 'Cash-out exit link',
      detail: 'Directly feeds ATM / liquidation sink',
      delta: 14,
      kind: 'risk',
    });
  }

  // 8. Off-Hours Automated Hopping
  if (f.offHoursRatio >= 0.65 && (f.totalInflow + f.totalOutflow) >= 80000) {
    raw += 10;
    reasons.push({
      code: 'OFF_HOURS',
      label: 'Off-hours activity',
      detail: `${Math.round(f.offHoursRatio * 100)}% volume between 22:00–06:00 IST`,
      delta: 10,
      kind: 'risk',
    });
  }

  // --- MERCHANT SHIELD CREDITS (Negative Counterfactual Factors!) ---
  if (f.repeatCounterpartyRatio >= 0.45 && f.uniqueInPartners >= 4) {
    raw -= 24;
    reasons.push({
      code: 'SHIELD_REPEAT',
      label: 'Repeat customer loyalty',
      detail: `${Math.round(f.repeatCounterpartyRatio * 100)}% repeat counterparties (${f.uniqueInPartners} payers)`,
      delta: -24,
      kind: 'shield',
    });
  }

  if (f.medianDwellMinutes !== null && f.medianDwellMinutes >= 240) {
    raw -= 18;
    reasons.push({
      code: 'SHIELD_SETTLE',
      label: 'Healthy settlement dwell',
      detail: `Median hold ${(f.medianDwellMinutes / 60).toFixed(1)}h (normal commerce)`,
      delta: -18,
      kind: 'shield',
    });
  }

  if (acc.accountAgeDays >= 730 && f.burstSpikeRatio < 6) {
    raw -= 12;
    reasons.push({
      code: 'SHIELD_MATURE',
      label: 'Mature account history',
      detail: `${Math.floor(acc.accountAgeDays / 365)}y+ tenure within normal baseline`,
      delta: -12,
      kind: 'shield',
    });
  }

  if (f.offHoursRatio <= 0.12 && (f.txInCount + f.txOutCount) >= 6) {
    raw -= 10;
    reasons.push({
      code: 'SHIELD_HOURS',
      label: 'Business-hours cadence',
      detail: 'Consistent daytime commercial activity',
      delta: -10,
      kind: 'shield',
    });
  }

  return {
    score: Math.round(clamp(raw, 2, 99)),
    reasons: reasons.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)),
  };
}

/**
 * Naive Rule Baseline Engine: mimics traditional static bank rules
 * (flags high volume >= ₹1.4L OR >= 8 txns).
 * Intentionally catches some mules while falsely freezing innocent merchants & missing smurfing!
 */
function computeNaiveFlag(f: AccountFeatures): { flagged: boolean; reason: string } {
  const volume = f.totalInflow + f.totalOutflow;
  const count = f.txInCount + f.txOutCount;
  if (count >= 9 && volume >= 100000) {
    return { flagged: true, reason: `High txn count (${count} txns ≥ 9)` };
  }
  if (volume >= 360000) {
    return { flagged: true, reason: `High volume (₹${Math.round(volume / 1000)}k ≥ ₹360k)` };
  }
  return { flagged: false, reason: 'Below static thresholds' };
}

function tierForScore(score: number, threshold: number): AccountScore['riskTier'] {
  if (score >= Math.max(76, threshold + 16)) return 'critical';
  if (score >= threshold) return 'elevated';
  if (score >= Math.max(30, threshold - 20)) return 'watch';
  return 'cleared';
}

function buildConfusion(
  accounts: Account[],
  scores: Map<string, AccountScore>,
  useGraph: boolean,
  customThreshold?: number
): ConfusionCounts {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let merchantFp = 0;
  let merchantTotal = 0;
  let illicitCaughtAmount = 0;
  let illicitTotalAmount = 0;
  let innocentFrozenAmount = 0;

  for (const a of accounts) {
    const s = scores.get(a.id);
    if (!s) continue;
    const predicted = useGraph
      ? customThreshold !== undefined
        ? s.score >= customThreshold
        : s.flaggedByGraph
      : s.flaggedByNaive;

    const flow = Math.max(s.features.totalInflow, s.features.totalOutflow);
    if (a.isBenignHub) {
      merchantTotal++;
      if (predicted) merchantFp++;
    }

    if (a.isGroundTruthMule) {
      illicitTotalAmount += flow;
      if (predicted) {
        tp++;
        illicitCaughtAmount += flow;
      } else {
        fn++;
      }
    } else {
      if (predicted) {
        fp++;
        innocentFrozenAmount += flow;
      } else {
        tn++;
      }
    }
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const fpr = fp + tn > 0 ? fp / (fp + tn) : 0;
  const merchantFpr = merchantTotal > 0 ? merchantFp / merchantTotal : 0;

  return {
    tp,
    fp,
    tn,
    fn,
    merchantFp,
    merchantTotal,
    precision,
    recall,
    f1,
    fpr,
    merchantFpr,
    illicitCaughtAmount,
    illicitTotalAmount,
    innocentFrozenAmount,
  };
}

/**
 * Simulates freezing a single account and traces all downstream illicit & innocent
 * transaction flows interrupted by removing that node from the graph.
 */
export function simulateFreeze(
  nodeId: string,
  accounts: Account[],
  transactions: Transaction[],
  scores: Map<string, AccountScore>
): FreezeSimulation {
  const accountMap = new Map<string, Account>();
  for (const a of accounts) accountMap.set(a.id, a);

  const outMap = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const list = outMap.get(tx.from) ?? [];
    list.push(tx);
    outMap.set(tx.from, list);
  }

  const totalIllicitInGraph = transactions
    .filter((t) => t.isIllicit)
    .reduce((s, t) => s + t.amount, 0);

  // BFS downstream starting from transactions touching frozen node
  const blockedTxIds = new Set<string>();
  const touchedAccounts = new Set<string>([nodeId]);
  const queue: { accId: string; minTime: number; isIllicitBranch: boolean }[] = [];

  for (const tx of transactions) {
    if (tx.from === nodeId || tx.to === nodeId) {
      if (!blockedTxIds.has(tx.id)) {
        blockedTxIds.add(tx.id);
        if (tx.from === nodeId) {
          queue.push({ accId: tx.to, minTime: tx.timestampMin, isIllicitBranch: tx.isIllicit });
          touchedAccounts.add(tx.to);
        }
      }
    }
  }

  // Propagate downstream cut along time-respecting illicit hops
  while (queue.length > 0) {
    const { accId, minTime, isIllicitBranch } = queue.shift()!;
    const nexts = outMap.get(accId) ?? [];
    for (const tx of nexts) {
      if (tx.timestampMin >= minTime && isIllicitBranch && tx.isIllicit && !blockedTxIds.has(tx.id)) {
        blockedTxIds.add(tx.id);
        touchedAccounts.add(tx.to);
        queue.push({ accId: tx.to, minTime: tx.timestampMin, isIllicitBranch: true });
      }
    }
  }

  let blockedIllicitAmount = 0;
  let collateralInnocentAmount = 0;
  const innocentAffected = new Set<string>();

  for (const tx of transactions) {
    if (!blockedTxIds.has(tx.id)) continue;
    if (tx.isIllicit) {
      blockedIllicitAmount += tx.amount;
    } else {
      collateralInnocentAmount += tx.amount;
      if (!accountMap.get(tx.from)?.isGroundTruthMule) innocentAffected.add(tx.from);
      if (!accountMap.get(tx.to)?.isGroundTruthMule) innocentAffected.add(tx.to);
    }
  }

  const targetIsInnocent = !(accountMap.get(nodeId)?.isGroundTruthMule ?? false);
  const targetRiskBonus = (scores.get(nodeId)?.score ?? 0) * 1500;
  const netUtilityScore =
    blockedIllicitAmount - collateralInnocentAmount * 2.5 - (targetIsInnocent ? 200000 : 0) + targetRiskBonus;

  return {
    nodeId,
    blockedTxIds,
    blockedIllicitAmount,
    totalIllicitInGraph,
    pctIllicitBlocked: totalIllicitInGraph > 0 ? Math.min(100, (blockedIllicitAmount / totalIllicitInGraph) * 100) : 0,
    collateralInnocentAmount,
    collateralInnocentAccounts: innocentAffected.size,
    downstreamReachedCount: Math.max(0, touchedAccounts.size - 1),
    netUtilityScore,
  };
}

function buildClusters(
  accounts: Account[],
  transactions: Transaction[],
  scores: Map<string, AccountScore>
): DetectedCluster[] {
  const flaggedIds = new Set<string>();
  for (const [id, s] of scores.entries()) {
    if (s.flaggedByGraph) flaggedIds.add(id);
  }
  if (flaggedIds.size === 0) return [];

  // Union-Find over flagged accounts connected by any visible transaction
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    let cur = x;
    while (cur !== r) {
      const next = parent.get(cur)!;
      parent.set(cur, r);
      cur = next;
    }
    return r;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };

  for (const id of flaggedIds) parent.set(id, id);
  for (const tx of transactions) {
    if (flaggedIds.has(tx.from) && flaggedIds.has(tx.to)) {
      union(tx.from, tx.to);
    }
  }

  const groups = new Map<string, string[]>();
  for (const id of flaggedIds) {
    const r = find(id);
    const arr = groups.get(r) ?? [];
    arr.push(id);
    groups.set(r, arr);
  }

  const accMap = new Map<string, Account>();
  for (const a of accounts) accMap.set(a.id, a);

  const clusters: DetectedCluster[] = [];
  let idx = 1;
  for (const memberIds of groups.values()) {
    const set = new Set(memberIds);
    const bankSet = new Set<BankId>();
    let sumScore = 0;
    let maxScore = 0;
    let minDwell: number | null = null;
    let hasMule = false;
    const typoVotes = new Map<string, number>();

    for (const id of memberIds) {
      const acc = accMap.get(id)!;
      const sc = scores.get(id)!;
      bankSet.add(acc.bankId);
      sumScore += sc.score;
      maxScore = Math.max(maxScore, sc.score);
      if (acc.isGroundTruthMule) hasMule = true;
      if (sc.features.medianDwellMinutes !== null) {
        minDwell = minDwell === null ? sc.features.medianDwellMinutes : Math.min(minDwell, sc.features.medianDwellMinutes);
      }
      for (const r of sc.reasons) {
        if (r.kind === 'risk') {
          typoVotes.set(r.label, (typoVotes.get(r.label) ?? 0) + r.delta);
        }
      }
    }

    let totalVolume = 0;
    let illicitVolume = 0;
    for (const tx of transactions) {
      if (set.has(tx.from) || set.has(tx.to)) {
        totalVolume += tx.amount;
        if (tx.isIllicit) illicitVolume += tx.amount;
      }
    }

    const topTypo =
      [...typoVotes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Suspicious relay';

    const clusterId = `CLU-${String(idx++).padStart(2, '0')}`;
    for (const id of memberIds) {
      const s = scores.get(id);
      if (s) s.clusterId = clusterId;
    }

    clusters.push({
      id: clusterId,
      label: `Cluster ${clusterId.slice(-2)}`,
      accountIds: memberIds,
      bankIds: [...bankSet],
      avgScore: Math.round(sumScore / memberIds.length),
      maxScore,
      totalVolume,
      illicitVolume,
      minDwellMin: minDwell,
      primaryTypology: topTypo,
      containsGroundTruthMule: hasMule,
      isPureBenignFalsePositive: !hasMule,
    });
  }

  return clusters.sort((a, b) => b.illicitVolume + b.maxScore * 1000 - (a.illicitVolume + a.maxScore * 1000));
}

function scoreMapFor(
  dataset: Dataset,
  visibilityMode: VisibilityMode,
  siloBankId: BankId,
  threshold: number
) {
  const visibleTransactions = filterTransactionsForVisibility(
    dataset.accounts,
    dataset.transactions,
    visibilityMode,
    siloBankId
  );
  const { features, edgeDwellMap } = extractGraphFeatures(dataset.accounts, visibleTransactions);
  const scores = new Map<string, AccountScore>();

  for (const acc of dataset.accounts) {
    const f = features.get(acc.id)!;
    const { score, reasons } = computeSingleScore(acc, f, visibilityMode);
    const naive = computeNaiveFlag(f);
    const visibleTxCount = f.txInCount + f.txOutCount;
    const isHiddenInSilo =
      visibilityMode === 'siloed' && acc.bankId !== siloBankId && visibleTxCount === 0;

    scores.set(acc.id, {
      accountId: acc.id,
      score,
      riskTier: tierForScore(score, threshold),
      flaggedByGraph: score >= threshold,
      flaggedByNaive: naive.flagged,
      naiveReason: naive.reason,
      features: f,
      reasons,
      clusterId: null,
      visibleTxCount,
      isHiddenInSilo,
    });
  }

  return { visibleTransactions, scores, edgeDwellMap };
}

export function analyzeDataset(
  dataset: Dataset,
  visibilityMode: VisibilityMode,
  siloBankId: BankId,
  threshold: number
): AnalysisResult {
  const { visibleTransactions, scores, edgeDwellMap } = scoreMapFor(
    dataset,
    visibilityMode,
    siloBankId,
    threshold
  );

  const clusters = buildClusters(dataset.accounts, visibleTransactions, scores);
  const graphMetrics = buildConfusion(dataset.accounts, scores, true);
  const naiveMetrics = buildConfusion(dataset.accounts, scores, false);

  // Threshold sweep curve (0..96 step 4)
  const curve: ThresholdCurvePoint[] = [];
  for (let th = 4; th <= 96; th += 4) {
    const m = buildConfusion(dataset.accounts, scores, true, th);
    curve.push({
      threshold: th,
      precision: m.precision,
      recall: m.recall,
      f1: m.f1,
      merchantFpr: m.merchantFpr,
    });
  }

  // Reference comparison: Cross-bank Consortium vs Siloed bank recall gap
  const consRef =
    visibilityMode === 'consortium'
      ? graphMetrics
      : buildConfusion(
          dataset.accounts,
          scoreMapFor(dataset, 'consortium', siloBankId, threshold).scores,
          true
        );
  const siloRef =
    visibilityMode === 'siloed'
      ? graphMetrics
      : buildConfusion(
          dataset.accounts,
          scoreMapFor(dataset, 'siloed', siloBankId, threshold).scores,
          true
        );

  // Find Optimal Min-Cut Freeze node maximizing illicit flow blocked minus collateral
  let optimalFreezeNodeId: string | null = null;
  let optimalFreezePreview: FreezeSimulation | null = null;
  for (const acc of dataset.accounts) {
    const s = scores.get(acc.id);
    if (!s || !s.flaggedByGraph) continue;
    const sim = simulateFreeze(acc.id, dataset.accounts, visibleTransactions, scores);
    if (!optimalFreezePreview || sim.netUtilityScore > optimalFreezePreview.netUtilityScore) {
      optimalFreezePreview = sim;
      optimalFreezeNodeId = acc.id;
    }
  }

  return {
    visibilityMode,
    siloBankId,
    threshold,
    visibleTransactions,
    scores,
    clusters,
    graphMetrics,
    naiveMetrics,
    curve,
    optimalFreezeNodeId,
    optimalFreezePreview,
    siloRecallGap: consRef.recall - siloRef.recall,
    consortiumRecallRef: consRef.recall,
    siloRecallRef: siloRef.recall,
    edgeDwellMap,
  };
}
