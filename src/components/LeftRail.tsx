import {
  AlertTriangle,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  Store,
  Target,
  Zap,
} from 'lucide-react';
import type { AnalysisResult, CaseDefinition, Dataset } from '../engine/types';
import type { InjectableScenario } from '../engine/generator';
import { formatINRCompact, formatPct } from '../engine/format';

interface LeftRailProps {
  dataset: Dataset;
  analysis: AnalysisResult;
  threshold: number;
  onThresholdChange: (val: number) => void;
  selectedCaseId: string | null;
  onSelectCase: (caseId: string | null) => void;
  onInject: (kind: InjectableScenario) => void;
  onSeedChange: (seed: number) => void;
  onApplyOptimalFreeze: () => void;
  frozenNodeId: string | null;
  onClearFreeze: () => void;
}

const SEEDS = [42, 108, 256, 777];

export function LeftRail({
  dataset,
  analysis,
  threshold,
  onThresholdChange,
  selectedCaseId,
  onSelectCase,
  onInject,
  onSeedChange,
  onApplyOptimalFreeze,
  frozenNodeId,
  onClearFreeze,
}: LeftRailProps) {
  const muleCases = dataset.cases.filter((c) => c.kind === 'mule_ring');
  const shieldCases = dataset.cases.filter((c) => c.kind === 'benign_shield');

  const getCaseStats = (c: CaseDefinition) => {
    const members = dataset.accounts.filter((a) => a.caseId === c.id);
    const flaggedCount = members.filter((m) => analysis.scores.get(m.id)?.flaggedByGraph).length;
    const vol = dataset.transactions
      .filter((t) => t.caseId === c.id)
      .reduce((sum, t) => sum + t.amount, 0);
    return { count: members.length, flaggedCount, vol };
  };

  return (
    <aside className="flex h-full w-full flex-col gap-3 overflow-y-auto border-r border-slate-800 bg-[#070d1a] p-3 lg:w-[248px] lg:shrink-0">
      {/* Simple 3-Number Scorecard */}
      <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-2.5">
        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-300">
          <span>Scorecard</span>
          <span className="font-mono text-[10px] text-slate-500">
            {analysis.visibilityMode === 'consortium' ? '5 Banks' : analysis.siloBankId}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <div className="rounded-lg bg-[#0f172a] p-2">
            <div
              className={`font-mono text-base font-bold tabular-nums ${
                analysis.graphMetrics.recall >= 0.8 ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {formatPct(analysis.graphMetrics.recall)}
            </div>
            <div className="text-[10px] text-slate-400">Scams Caught</div>
          </div>
          <div className="rounded-lg bg-[#0f172a] p-2">
            <div
              className={`font-mono text-base font-bold tabular-nums ${
                analysis.graphMetrics.merchantFp === 0 ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {analysis.graphMetrics.merchantFp} / {analysis.graphMetrics.merchantTotal}
            </div>
            <div className="text-[10px] text-slate-400">Shops Frozen</div>
          </div>
        </div>
        <p className="mt-2 text-[10px] text-slate-400">
          Basic bank rules froze{' '}
          <span className="font-mono font-semibold text-amber-300">
            {analysis.naiveMetrics.merchantFp} innocent hubs
          </span>
          .
        </p>
      </section>

      {/* Story Spotlight Picker */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
            <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
            Pick a Story
          </span>
          <button
            type="button"
            onClick={() => onSelectCase('__ALL_RINGS__')}
            className={`cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-medium transition ${
              selectedCaseId === '__ALL_RINGS__'
                ? 'bg-sky-500/20 text-sky-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            All Rings
          </button>
        </div>

        <div className="space-y-1.5">
          {muleCases.map((c) => {
            const st = getCaseStats(c);
            const active = selectedCaseId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCase(c.id)}
                className={`w-full cursor-pointer rounded-lg border p-2 text-left transition ${
                  active
                    ? 'border-red-400/70 bg-red-500/15'
                    : 'border-slate-800 bg-[#0b1120] hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-slate-100">{c.title}</span>
                  <span className="rounded bg-red-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-300 tabular-nums">
                    {st.flaggedCount}/{st.count}
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] text-slate-400">{c.subtitle}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Safe Shops (Proof they aren't wrongly blocked) */}
      <section className="space-y-1.5">
        <div className="flex items-center gap-1.5 px-1 text-[11px] font-semibold text-slate-300">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Innocent Shops (Safe)
        </div>
        <div className="space-y-1.5">
          {shieldCases.map((c) => {
            const st = getCaseStats(c);
            const active = selectedCaseId === c.id;
            const safe = st.flaggedCount === 0;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCase(c.id)}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
                  active
                    ? 'border-emerald-400/70 bg-emerald-500/15'
                    : 'border-slate-800 bg-[#0b1120] hover:border-slate-600'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate text-xs font-medium text-slate-100">
                  <Store className="h-3 w-3 shrink-0 text-emerald-400" />
                  <span className="truncate">{c.title}</span>
                </span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    safe ? 'bg-emerald-500/20 text-emerald-300' : 'bg-red-500/20 text-red-300'
                  }`}
                >
                  {safe ? 'SAFE' : 'ERR'}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Best 1-Click Freeze */}
      {analysis.optimalFreezePreview && (
        <section className="rounded-xl border border-sky-500/30 bg-sky-500/6 p-2.5">
          <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-sky-200">
            <Target className="h-3.5 w-3.5 text-sky-400" />
            Best Freeze Action
          </div>
          <p className="mb-2 text-[11px] leading-snug text-slate-300">
            Stop <strong className="font-mono text-emerald-300">{formatINRCompact(analysis.optimalFreezePreview.blockedIllicitAmount)}</strong>{' '}
            by freezing just <strong className="font-mono text-sky-300">{analysis.optimalFreezeNodeId}</strong> —{' '}
            <strong>₹0</strong> harm to real customers.
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={onApplyOptimalFreeze}
              className="flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-sky-500 px-2 py-1.5 text-[11px] font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              <Zap className="h-3 w-3" />
              {frozenNodeId === analysis.optimalFreezeNodeId ? 'Frozen!' : 'Freeze Now'}
            </button>
            {frozenNodeId && (
              <button
                type="button"
                onClick={onClearFreeze}
                className="cursor-pointer rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-[11px] text-slate-200"
              >
                Undo
              </button>
            )}
          </div>
        </section>
      )}

      {/* Sensitivity + Live Red-Team Test */}
      <section className="mt-auto space-y-2.5 rounded-xl border border-slate-800 bg-[#0b1120] p-2.5">
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <label htmlFor="risk-threshold" className="font-medium text-slate-300">
              Strictness
            </label>
            <span className="font-mono text-[10px] font-bold text-sky-300 tabular-nums">
              {threshold} / 100
            </span>
          </div>
          <input
            id="risk-threshold"
            type="range"
            min={20}
            max={92}
            step={2}
            value={threshold}
            onChange={(e) => onThresholdChange(Number(e.target.value))}
            className="intel-slider w-full"
          />
          <div className="mt-0.5 flex justify-between text-[9.5px] text-slate-500">
            <span>Catch more</span>
            <span>Fewer alerts</span>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-2">
          <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <FlaskConical className="h-3 w-3 text-violet-400" />
            Test Live Attack
          </div>
          <div className="grid grid-cols-2 gap-1">
            {[
              { kind: 'layering_ring' as const, label: '+ Scam Ring' },
              { kind: 'wash_loop' as const, label: '+ Wash Loop' },
              { kind: 'structuring' as const, label: '+ Split Trick' },
              { kind: 'stealth_evader' as const, label: '+ Stealth' },
              { kind: 'benign_merchant_spike' as const, label: '+ Good Shop' },
            ].map((b) => (
              <button
                key={b.kind}
                type="button"
                onClick={() => onInject(b.kind)}
                className={`cursor-pointer rounded border border-slate-700 bg-[#0f172a] px-1.5 py-1 text-[10px] font-medium text-slate-200 transition hover:border-sky-400 ${
                  b.kind === 'benign_merchant_spike' ? 'col-span-2 hover:border-emerald-400' : ''
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-800 pt-2">
          <span className="text-[10px] text-slate-500">Dataset</span>
          <div className="flex items-center gap-1">
            {SEEDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSeedChange(s)}
                className={`cursor-pointer rounded px-1.5 py-0.5 font-mono text-[10px] ${
                  dataset.seed === s ? 'bg-sky-500/25 text-sky-200' : 'text-slate-400 hover:bg-slate-800'
                }`}
              >
                #{s}
              </button>
            ))}
            <button
              type="button"
              title="Reset"
              onClick={() => onSeedChange(dataset.seed)}
              className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-white"
            >
              <RefreshCw className="h-3 w-3" />
            </button>
          </div>
        </div>
      </section>
    </aside>
  );
}
