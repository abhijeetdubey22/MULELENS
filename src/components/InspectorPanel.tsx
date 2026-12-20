import { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Check,
  Copy,
  Download,
  ShieldCheck,
  Snowflake,
  X,
} from 'lucide-react';
import type {
  Account,
  AnalysisResult,
  Dataset,
  FreezeSimulation,
} from '../engine/types';
import { formatDwell, formatINR, formatINRCompact, formatSimTime } from '../engine/format';
import { buildSarMarkdown, downloadJson } from '../engine/sarExport';
import { simulateFreeze } from '../engine/scorer';

interface InspectorPanelProps {
  dataset: Dataset;
  analysis: AnalysisResult;
  selectedAccountId: string | null;
  onSelectAccount: (id: string | null) => void;
  frozenNodeId: string | null;
  onToggleFreeze: (nodeId: string) => void;
  onCloseMobile?: () => void;
}

export function InspectorPanel({
  dataset,
  analysis,
  selectedAccountId,
  onSelectAccount,
  frozenNodeId,
  onToggleFreeze,
  onCloseMobile,
}: InspectorPanelProps) {
  const [copied, setCopied] = useState(false);

  const account = useMemo(
    () => (selectedAccountId ? dataset.accounts.find((a) => a.id === selectedAccountId) ?? null : null),
    [dataset.accounts, selectedAccountId]
  );

  const score = account ? analysis.scores.get(account.id) ?? null : null;

  const freezePreview: FreezeSimulation | null = useMemo(() => {
    if (!account) return null;
    return simulateFreeze(account.id, dataset.accounts, analysis.visibleTransactions, analysis.scores);
  }, [account, dataset.accounts, analysis.visibleTransactions, analysis.scores]);

  const relatedTxns = useMemo(() => {
    if (!account) return [];
    return analysis.visibleTransactions
      .filter((t) => t.from === account.id || t.to === account.id)
      .sort((a, b) => a.timestampMin - b.timestampMin);
  }, [account, analysis.visibleTransactions]);

  const accMap = useMemo(() => {
    const m = new Map<string, Account>();
    for (const a of dataset.accounts) m.set(a.id, a);
    return m;
  }, [dataset.accounts]);

  const handleCopySar = async () => {
    if (!account || !score) return;
    try {
      await navigator.clipboard.writeText(buildSarMarkdown(account, score, dataset, analysis, freezePreview));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted frames
    }
  };

  const handleDownloadJson = () => {
    if (!account || !score) return;
    downloadJson(`mulelens-report-${account.tokenHash}.json`, {
      simulationOnly: true,
      challengeId: 'FIN06',
      tokenHash: account.tokenHash,
      bankId: account.bankId,
      visibilityMode: analysis.visibilityMode,
      riskScore: score.score,
      flaggedByGraph: score.flaggedByGraph,
      flaggedByNaive: score.flaggedByNaive,
      reasons: score.reasons,
      freezeSimulation: freezePreview
        ? {
            blockedIllicitAmount: freezePreview.blockedIllicitAmount,
            pctIllicitBlocked: freezePreview.pctIllicitBlocked,
            collateralInnocentAmount: freezePreview.collateralInnocentAmount,
          }
        : null,
      evidenceTransactions: relatedTxns,
    });
  };

  // Friendly 3-Second Judge Briefing when no account is selected!
  if (!account || !score) {
    return (
      <aside className="flex h-full w-full flex-col gap-3 overflow-y-auto border-l border-slate-800 bg-[#070d1a] p-3 lg:w-[292px] lg:shrink-0">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-white">What You Are Seeing</h2>
          {onCloseMobile && (
            <button type="button" onClick={onCloseMobile} className="cursor-pointer rounded p-1 text-slate-400 lg:hidden">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#0b1120] p-3 text-xs leading-relaxed text-slate-300">
          <div>
            <div className="mb-0.5 font-semibold text-sky-300">1. The Problem</div>
            <p className="text-[11px] text-slate-400">
              Scammers bounce stolen money across <strong className="text-slate-200">5 banks in 14 minutes</strong>. Each bank only sees its own small slice.
            </p>
          </div>
          <div className="border-t border-slate-800 pt-2">
            <div className="mb-0.5 font-semibold text-emerald-300">2. Our Fix (Minimal Data)</div>
            <p className="text-[11px] text-slate-400">
              Banks share only pseudonymised ID tokens — never names or balances. MuleLens links the hidden path and keeps real shops green.
            </p>
          </div>
          <div className="border-t border-slate-800 pt-2">
            <div className="mb-0.5 font-semibold text-amber-300">3. Try It Now</div>
            <p className="text-[11px] text-slate-400">
              Click <strong className="text-slate-200">1 Bank Only</strong> in the top bar to watch the scam vanish — or click any circle to inspect why it was flagged.
            </p>
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-slate-800 bg-[#0b1120] p-3">
          <div className="text-[11px] font-semibold text-slate-300">Why MuleLens Wins</div>
          <div className="flex items-center justify-between rounded-lg bg-[#0f172a] px-2.5 py-2 text-[11px]">
            <span className="text-slate-400">Basic Bank Rules Froze</span>
            <span className="font-mono font-bold text-amber-300 tabular-nums">
              {formatINR(analysis.naiveMetrics.innocentFrozenAmount)}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-2 text-[11px]">
            <span className="text-emerald-200">MuleLens Froze</span>
            <span className="font-mono font-bold text-emerald-300 tabular-nums">
              {formatINR(analysis.graphMetrics.innocentFrozenAmount)}
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-2 text-[11px]">
            <span className="text-sky-200">Extra Fraud Caught</span>
            <span className="font-mono font-bold text-sky-300 tabular-nums">
              +{Math.round(Math.max(0, analysis.siloRecallGap) * 100)}%
            </span>
          </div>
        </div>
      </aside>
    );
  }

  const isFrozen = frozenNodeId === account.id;
  const strokeColor =
    score.riskTier === 'critical'
      ? '#ef4444'
      : score.riskTier === 'elevated'
        ? '#f59e0b'
        : account.isBenignHub
          ? '#22c55e'
          : '#38bdf8';

  const ringCirc = 2 * Math.PI * 24;
  const ringOffset = ringCirc * (1 - score.score / 100);
  const verdictLabel = score.flaggedByGraph
    ? 'Flagged as Fraud Mule'
    : account.isBenignHub
      ? 'Protected Real Business'
      : account.role === 'victim'
        ? 'Scam Victim Account'
        : 'Normal Account';

  return (
    <aside className="flex h-full w-full flex-col gap-3 overflow-y-auto border-l border-slate-800 bg-[#070d1a] p-3 lg:w-[298px] lg:shrink-0">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">{account.label}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-medium text-slate-200">{account.bankId}</span>
            <span className="font-mono text-sky-300" title="Privacy-preserving token alias (no PII)">
              {account.tokenHash}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelectAccount(null)}
          aria-label="Close details"
          className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Clear Human Verdict Card */}
      <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0b1120] p-3">
        <div className="relative h-14 w-14 shrink-0">
          <svg viewBox="0 0 60 60" className="h-full w-full -rotate-90">
            <circle cx="30" cy="30" r="24" fill="none" stroke="#1e293b" strokeWidth="5.5" />
            <circle
              cx="30"
              cy="30"
              r="24"
              fill="none"
              stroke={strokeColor}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringOffset}
              style={{ transition: 'stroke-dashoffset 280ms ease' }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center font-mono text-sm font-bold text-white tabular-nums">
            {score.score}
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="text-xs font-semibold text-white">{verdictLabel}</div>
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-slate-400">Basic Bank Rule:</span>
            <span className={`font-semibold ${score.flaggedByNaive ? 'text-amber-300' : 'text-slate-400'}`}>
              {score.flaggedByNaive ? 'Would Freeze' : 'Missed'}
            </span>
          </div>
        </div>
      </div>

      {/* Freeze Impact Button */}
      {freezePreview && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/6 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-200">
              <Snowflake className="h-3.5 w-3.5 text-sky-400" />
              What If We Freeze?
            </span>
            <button
              type="button"
              onClick={() => onToggleFreeze(account.id)}
              className={`cursor-pointer rounded-md px-2.5 py-1 text-[10px] font-semibold transition ${
                isFrozen
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-sky-500/20 text-sky-100 ring-1 ring-sky-400/40 hover:bg-sky-500/30'
              }`}
            >
              {isFrozen ? 'Unfreeze' : 'Freeze Account'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            <div className="rounded-lg bg-[#070d1a] p-2">
              <div className="text-slate-400">Fraud Stopped</div>
              <div className="mt-0.5 font-mono text-xs font-bold text-emerald-300 tabular-nums">
                {formatINRCompact(freezePreview.blockedIllicitAmount)}
              </div>
            </div>
            <div className="rounded-lg bg-[#070d1a] p-2">
              <div className="text-slate-400">Innocent Harm</div>
              <div
                className={`mt-0.5 font-mono text-xs font-bold tabular-nums ${
                  freezePreview.collateralInnocentAmount === 0 ? 'text-emerald-300' : 'text-red-300'
                }`}
              >
                {formatINRCompact(freezePreview.collateralInnocentAmount)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Plain-English Reasons */}
      <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-3">
        <div className="mb-2 text-[11px] font-semibold text-slate-300">
          {score.flaggedByGraph ? 'Why It Was Flagged' : 'Why It Stayed Safe'}
        </div>
        {score.reasons.length === 0 ? (
          <p className="text-[11px] text-slate-400">Normal everyday activity with no red flags.</p>
        ) : (
          <div className="space-y-2">
            {score.reasons.slice(0, 5).map((r) => {
              const isRisk = r.kind === 'risk';
              return (
                <div key={r.code} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="flex items-center gap-1 font-medium text-slate-100">
                      {isRisk ? (
                        <AlertOctagon className="h-3 w-3 shrink-0 text-red-400" />
                      ) : (
                        <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-400" />
                      )}
                      {r.label}
                    </span>
                    <span className={`font-mono text-[10px] font-bold ${isRisk ? 'text-red-300' : 'text-emerald-300'}`}>
                      {r.delta > 0 ? `+${r.delta}` : r.delta}
                    </span>
                  </div>
                  <p className="pl-4 text-[10px] text-slate-400">{r.detail}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Transfers */}
      <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-3">
        <div className="mb-2 text-[11px] font-semibold text-slate-300">
          Transfers ({relatedTxns.length})
        </div>
        <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
          {relatedTxns.length === 0 ? (
            <p className="text-[11px] text-slate-500">Hidden because another bank owns this leg.</p>
          ) : (
            relatedTxns.slice(0, 10).map((tx) => {
              const incoming = tx.to === account.id;
              const otherId = incoming ? tx.from : tx.to;
              const other = accMap.get(otherId);
              const dwell = analysis.edgeDwellMap.get(tx.id);
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onSelectAccount(otherId)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg bg-[#0f172a] px-2 py-1.5 text-left transition hover:bg-slate-800"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[11px] text-slate-200">
                      <span className={`font-mono text-[9.5px] font-bold ${incoming ? 'text-amber-300' : 'text-sky-300'}`}>
                        {incoming ? 'FROM' : 'TO'}
                      </span>
                      <ArrowRight className="h-2.5 w-2.5 text-slate-500" />
                      <span className="truncate">{other?.label ?? otherId}</span>
                    </div>
                    <div className="font-mono text-[9.5px] text-slate-500">
                      {formatSimTime(dataset.startEpochMs, tx.timestampMin)}
                      {dwell !== undefined && !incoming ? ` · ${formatDwell(dwell)} hold` : ''}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-semibold text-white tabular-nums">
                    {formatINRCompact(tx.amount)}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Export */}
      <div className="mt-auto flex gap-2">
        <button
          type="button"
          onClick={handleCopySar}
          className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-[#0f172a] px-2.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-sky-400" />}
          {copied ? 'Copied!' : 'Copy Report'}
        </button>
        <button
          type="button"
          onClick={handleDownloadJson}
          className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#0f172a] px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" />
          JSON
        </button>
      </div>
    </aside>
  );
}
