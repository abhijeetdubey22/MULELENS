import type { Account, AccountScore, AnalysisResult, Dataset, FreezeSimulation } from './types';
import { formatDwell, formatINR, formatPct, formatSimTime } from './format';

export function buildSarMarkdown(
  account: Account,
  score: AccountScore,
  dataset: Dataset,
  analysis: AnalysisResult,
  freezePreview: FreezeSimulation | null
): string {
  const related = analysis.visibleTransactions
    .filter((tx) => tx.from === account.id || tx.to === account.id)
    .sort((a, b) => a.timestampMin - b.timestampMin)
    .slice(0, 12);

  const lines = [
    '# SUSPICIOUS ACTIVITY REPORT (SIMULATION ONLY)',
    '',
    '> **Disclaimer:** 100% synthetic data generated for DECODEP HACKDAY 2.0 (`FIN06`). No real accounts, funds, or PII.',
    '',
    `- **Privacy Token Alias:** \`${account.tokenHash}\``,
    `- **Institution:** ${account.bankId}`,
    `- **Visibility Mode:** ${analysis.visibilityMode === 'consortium' ? 'Cross-Bank Consortium (Tokenized)' : `Single-Bank Silo (${analysis.siloBankId})`}`,
    `- **Graph Risk Score:** **${score.score}/100** (${score.riskTier.toUpperCase()})`,
    `- **Threshold Applied:** ${analysis.threshold}`,
    `- **Naive Static Rule Verdict:** ${score.flaggedByNaive ? `FLAGGED (${score.naiveReason})` : 'MISSED / CLEARED'}`,
    `- **Cluster ID:** ${score.clusterId ?? 'Standalone'}`,
    '',
    '## Explainable Factor Decomposition',
    ...score.reasons.map(
      (r) => `- [${r.kind === 'risk' ? 'RISK' : 'SHIELD'}] **${r.label}** (${r.delta > 0 ? `+${r.delta}` : r.delta}): ${r.detail}`
    ),
    '',
    '## Quantitative Flow Profile',
    `- Inflow: ${formatINR(score.features.totalInflow)} (${score.features.txInCount} txns)`,
    `- Outflow: ${formatINR(score.features.totalOutflow)} (${score.features.txOutCount} txns)`,
    `- Pass-Through Ratio: ${Math.round(score.features.passThroughRatio * 100)}%`,
    `- Median Dwell Time: ${formatDwell(score.features.medianDwellMinutes)}`,
    `- 2-Hop Bank Reach: ${score.features.crossBankReach} institutions`,
    `- Cycles Detected: ${score.features.cycleCount}`,
    `- Repeat Counterparty Ratio: ${Math.round(score.features.repeatCounterpartyRatio * 100)}%`,
    '',
  ];

  if (freezePreview) {
    lines.push(
      '## Simulated Freeze / Interdiction Impact',
      `- Illicit Flow Blocked: **${formatINR(freezePreview.blockedIllicitAmount)}** (${freezePreview.pctIllicitBlocked.toFixed(1)}% of graph illicit volume)`,
      `- Innocent Collateral Amount: **${formatINR(freezePreview.collateralInnocentAmount)}** (${freezePreview.collateralInnocentAccounts} accounts)`,
      `- Downstream Hops Interrupted: ${freezePreview.downstreamReachedCount}`,
      ''
    );
  }

  lines.push(
    '## Sample Evidence Trail',
    ...related.map(
      (tx) =>
        `- \`${tx.id}\` | ${formatSimTime(dataset.startEpochMs, tx.timestampMin)} | ${tx.from} → ${tx.to} | ${formatINR(tx.amount)} | ${tx.channel}`
    ),
    '',
    `## Model Snapshot`,
    `- Precision: ${formatPct(analysis.graphMetrics.precision)} | Recall: ${formatPct(analysis.graphMetrics.recall)} | Merchant FPR: ${formatPct(analysis.graphMetrics.merchantFpr)}`
  );

  return lines.join('\n');
}

export function downloadJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
