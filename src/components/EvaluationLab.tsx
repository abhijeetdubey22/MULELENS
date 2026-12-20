import { useMemo } from 'react';
import {
  BrainCircuit,
  CheckCircle2,
  EyeOff,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type { AnalysisResult, Dataset } from '../engine/types';
import { analyzeDataset } from '../engine/scorer';
import { generateDataset } from '../engine/generator';
import {
  ML_FEATURE_LABELS,
  computeHeuristicAuc,
  evaluateMLOnDataset,
  getTrainedMLModel,
} from '../engine/mlModel';
import { formatINR, formatPct } from '../engine/format';

interface EvaluationLabProps {
  dataset: Dataset;
  analysis: AnalysisResult;
  threshold: number;
  onThresholdChange: (val: number) => void;
  realisticNoise: boolean;
  onToggleNoise: () => void;
}

const STRESS_SEEDS = [42, 108, 256, 777, 999];

export function EvaluationLab({
  dataset,
  analysis,
  threshold,
  onThresholdChange,
  realisticNoise,
  onToggleNoise,
}: EvaluationLabProps) {
  const g = analysis.graphMetrics;
  const n = analysis.naiveMetrics;

  const mlModel = useMemo(() => getTrainedMLModel(), []);
  const mlEval = useMemo(
    () => evaluateMLOnDataset(dataset, analysis.visibleTransactions, threshold),
    [dataset, analysis.visibleTransactions, threshold]
  );
  const heurAuc = useMemo(
    () => computeHeuristicAuc(dataset, analysis.scores),
    [dataset, analysis.scores]
  );

  // Real multi-seed stability evaluation computed live across all 3 engines
  const stressResults = useMemo(() => {
    return STRESS_SEEDS.map((seed) => {
      const ds = seed === dataset.seed ? dataset : generateDataset(seed, realisticNoise);
      const res = analyzeDataset(ds, 'consortium', 'APEX', threshold);
      const siloRes = analyzeDataset(ds, 'siloed', 'APEX', threshold);
      const ml = evaluateMLOnDataset(ds, res.visibleTransactions, threshold);
      return {
        seed,
        precision: res.graphMetrics.precision,
        recall: res.graphMetrics.recall,
        f1: res.graphMetrics.f1,
        merchantFpr: res.graphMetrics.merchantFpr,
        naiveMerchantFpr: res.naiveMetrics.merchantFpr,
        siloRecall: siloRes.graphMetrics.recall,
        mlRocAuc: ml.rocAuc,
      };
    });
  }, [dataset, threshold, realisticNoise]);

  // SVG chart dimensions for interactive PR / Merchant FPR threshold curve
  const cw = 640;
  const ch = 220;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = cw - padL - padR;
  const innerH = ch - padT - padB;

  const xForTh = (th: number) => padL + ((th - 4) / 92) * innerW;
  const yForVal = (v: number) => padT + (1 - v) * innerH;

  const pathFor = (key: 'precision' | 'recall' | 'merchantFpr') =>
    analysis.curve
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xForTh(pt.threshold).toFixed(1)},${yForVal(pt[key]).toFixed(1)}`)
      .join(' ');

  return (
    <div className="h-full overflow-y-auto bg-[#020617] p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-slate-50">
              Evaluation Lab & Benchmark Proof
            </h1>
            <p className="text-xs text-slate-400">
              Live deterministic metrics computed directly from the active graph — zero hardcoded numbers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleNoise}
              className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-medium transition ${
                realisticNoise
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-slate-700 bg-[#0b1120] text-slate-300 hover:border-slate-500'
              }`}
            >
              {realisticNoise ? 'Realistic Bank Noise: ON' : 'Stress Test: Clean Mode'}
            </button>
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0b1120] px-3 py-2">
              <label htmlFor="eval-thresh" className="text-xs text-slate-300">
                Threshold
              </label>
              <input
                id="eval-thresh"
                type="range"
                min={20}
                max={92}
                step={2}
                value={threshold}
                onChange={(e) => onThresholdChange(Number(e.target.value))}
                className="intel-slider w-28"
              />
              <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                {threshold}
              </span>
            </div>
          </div>
        </div>

        {/* 3-Second Judge Hero Numbers */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-emerald-500/30 bg-[#0b1120] p-4">
            <div className="text-[11px] font-medium text-slate-400">Fraud Accounts Caught</div>
            <div className="mt-1 font-mono text-3xl font-bold text-emerald-400 tabular-nums">
              {formatPct(g.recall)}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              vs <span className="font-mono text-amber-300">{formatPct(analysis.siloRecallRef)}</span> from 1 bank alone
            </div>
          </div>
          <div className="rounded-xl border border-sky-500/30 bg-[#0b1120] p-4">
            <div className="text-[11px] font-medium text-slate-400">Good Merchants Frozen</div>
            <div className="mt-1 font-mono text-3xl font-bold text-sky-300 tabular-nums">
              {g.merchantFp} / {g.merchantTotal}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              vs <span className="font-mono text-red-300">{n.merchantFp} / {n.merchantTotal}</span> frozen by basic rules
            </div>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-[#0b1120] p-4">
            <div className="text-[11px] font-medium text-slate-400">Innocent Funds Protected</div>
            <div className="mt-1 font-mono text-3xl font-bold text-emerald-300 tabular-nums">
              {formatINR(Math.max(0, n.innocentFrozenAmount - g.innocentFrozenAmount))}
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              saved vs naive volume rules
            </div>
          </div>
        </div>

        {/* Head-to-Head Hero Callout */}
        <div className="grid gap-3 md:grid-cols-2">
          {/* Silo Blindspot Reveal */}
          <div className="rounded-xl border border-sky-500/30 bg-gradient-to-br from-sky-500/10 to-[#0b1120] p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
              <EyeOff className="h-4 w-4" />
              Why Cross-Bank Token Sharing Matters
            </div>
            <div className="space-y-2.5">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-300">Single-Bank Silo ({analysis.siloBankId} Only)</span>
                  <span className="font-mono font-semibold text-amber-300 tabular-nums">
                    {formatPct(analysis.siloRecallRef)} Recall
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-500/80 transition-all duration-300"
                    style={{ width: `${analysis.siloRecallRef * 100}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-100 font-medium">Cross-Bank Consortium (Hashed Tokens)</span>
                  <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                    {formatPct(analysis.consortiumRecallRef)} Recall
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${analysis.consortiumRecallRef * 100}%` }}
                  />
                </div>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-slate-300">
              Sharing zero-PII salted hashes closes a{' '}
              <span className="font-mono font-semibold text-sky-300">
                +{Math.round(Math.max(0, analysis.siloRecallGap) * 100)}%
              </span>{' '}
              detection blindspot caused by fragmented institutional silos.
            </p>
          </div>

          {/* Economic Damage Avoided */}
          <div className="rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-[#0b1120] p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              Merchant Shield Economic Impact
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-amber-500/25 bg-[#070d1a] p-3">
                <div className="text-[11px] text-slate-400">Naive Rule Innocent Frozen</div>
                <div className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
                  {formatINR(n.innocentFrozenAmount)}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                  Merchant FPR: {formatPct(n.merchantFpr)} ({n.merchantFp}/{n.merchantTotal})
                </div>
              </div>
              <div className="rounded-lg border border-emerald-500/35 bg-[#070d1a] p-3">
                <div className="text-[11px] text-slate-400">MuleLens Innocent Frozen</div>
                <div className="mt-1 font-mono text-lg font-bold text-emerald-400 tabular-nums">
                  {formatINR(g.innocentFrozenAmount)}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-emerald-300/90">
                  Merchant FPR: {formatPct(g.merchantFpr)} ({g.merchantFp}/{g.merchantTotal})
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Comparison Table + Confusion Matrices */}
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 lg:col-span-3">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <TrendingUp className="h-3.5 w-3.5 text-sky-400" />
              MuleLens Graph Engine vs. Naive Static Rules
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                    <th className="pb-2">Metric</th>
                    <th className="pb-2 text-right">Naive Rules</th>
                    <th className="pb-2 text-right text-sky-300">Graph Rules</th>
                    <th className="pb-2 text-right text-violet-300">Trained ML</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                  {[
                    { label: 'Precision', nv: n.precision, gv: g.precision, mv: mlEval.precision, fmt: formatPct },
                    { label: 'Recall', nv: n.recall, gv: g.recall, mv: mlEval.recall, fmt: formatPct },
                    { label: 'F1 Score', nv: n.f1, gv: g.f1, mv: mlEval.f1, fmt: formatPct },
                    { label: 'Overall FPR', nv: n.fpr, gv: g.fpr, mv: mlEval.fpr, fmt: formatPct },
                    { label: 'Merchant Hub FPR', nv: n.merchantFpr, gv: g.merchantFpr, mv: mlEval.merchantFpr, fmt: formatPct },
                  ].map((row) => (
                    <tr key={row.label}>
                      <td className="py-2.5 font-sans font-medium text-slate-200">{row.label}</td>
                      <td className="py-2.5 text-right text-slate-400">{row.fmt(row.nv)}</td>
                      <td className="py-2.5 text-right font-semibold text-sky-200">{row.fmt(row.gv)}</td>
                      <td className="py-2.5 text-right font-semibold text-violet-200">{row.fmt(row.mv)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td className="py-2.5 font-sans font-medium text-slate-200">ROC-AUC (Out-of-Sample)</td>
                    <td className="py-2.5 text-right text-slate-500">—</td>
                    <td className="py-2.5 text-right font-semibold text-emerald-300">{(heurAuc.rocAuc * 100).toFixed(1)}%</td>
                    <td className="py-2.5 text-right font-semibold text-emerald-300">{(mlEval.rocAuc * 100).toFixed(1)}%</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 font-sans font-medium text-slate-200">Illicit Flow Caught</td>
                    <td className="py-2.5 text-right text-slate-400">{formatINR(n.illicitCaughtAmount)}</td>
                    <td className="py-2.5 text-right font-semibold text-emerald-300">{formatINR(g.illicitCaughtAmount)}</td>
                    <td className="py-2.5 text-right font-semibold text-violet-200">{formatINR(mlEval.illicitCaughtAmount)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Confusion Matrix */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 lg:col-span-2">
            <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-300">
              Confusion Matrix (MuleLens)
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/12 p-3">
                <div className="font-mono text-xl font-bold text-emerald-300 tabular-nums">{g.tp}</div>
                <div className="text-[10px] font-medium text-emerald-200">True Positive</div>
                <div className="text-[9px] text-slate-400">Mule Caught</div>
              </div>
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                <div className="font-mono text-xl font-bold text-amber-300 tabular-nums">{g.fp}</div>
                <div className="text-[10px] font-medium text-amber-200">False Positive</div>
                <div className="text-[9px] text-slate-400">Innocent Flagged</div>
              </div>
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
                <div className="font-mono text-xl font-bold text-red-300 tabular-nums">{g.fn}</div>
                <div className="text-[10px] font-medium text-red-200">False Negative</div>
                <div className="text-[9px] text-slate-400">Mule Missed</div>
              </div>
              <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
                <div className="font-mono text-xl font-bold text-slate-200 tabular-nums">{g.tn}</div>
                <div className="text-[10px] font-medium text-slate-300">True Negative</div>
                <div className="text-[9px] text-slate-400">Clean Passed</div>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive SVG Threshold Sweep Chart */}
        <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Threshold Trade-off Curve (Click chart to tune threshold)
              </h2>
            </div>
            <div className="flex items-center gap-3 font-mono text-[10px]">
              <span className="flex items-center gap-1 text-sky-300">
                <span className="h-2 w-2 rounded-full bg-sky-400" /> Precision
              </span>
              <span className="flex items-center gap-1 text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Recall
              </span>
              <span className="flex items-center gap-1 text-red-300">
                <span className="h-2 w-2 rounded-full bg-red-400" /> Merchant FPR
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${cw} ${ch}`}
            className="w-full cursor-crosshair select-none"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const rx = ((e.clientX - rect.left) / rect.width) * cw;
              const ratio = Math.max(0, Math.min(1, (rx - padL) / innerW));
              const nextTh = Math.round((4 + ratio * 92) / 2) * 2;
              onThresholdChange(Math.max(20, Math.min(92, nextTh)));
            }}
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <g key={v}>
                <line
                  x1={padL}
                  y1={yForVal(v)}
                  x2={cw - padR}
                  y2={yForVal(v)}
                  stroke="#1e293b"
                  strokeDasharray={v === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 8}
                  y={yForVal(v) + 3.5}
                  textAnchor="end"
                  fill="#64748b"
                  fontSize={10}
                  fontFamily="Fira Code, monospace"
                >
                  {Math.round(v * 100)}%
                </text>
              </g>
            ))}

            {/* X-axis ticks */}
            {[10, 30, 50, 70, 90].map((th) => (
              <text
                key={th}
                x={xForTh(th)}
                y={ch - 10}
                textAnchor="middle"
                fill="#64748b"
                fontSize={10}
                fontFamily="Fira Code, monospace"
              >
                {th}
              </text>
            ))}

            <path d={pathFor('precision')} fill="none" stroke="#38bdf8" strokeWidth={2.2} />
            <path d={pathFor('recall')} fill="none" stroke="#22c55e" strokeWidth={2.2} />
            <path d={pathFor('merchantFpr')} fill="none" stroke="#ef4444" strokeWidth={2} strokeDasharray="5 3" />

            {/* Live threshold vertical line */}
            <line
              x1={xForTh(threshold)}
              y1={padT}
              x2={xForTh(threshold)}
              y2={ch - padB}
              stroke="#f8fafc"
              strokeWidth={1.2}
              strokeDasharray="3 3"
              opacity={0.75}
            />
            <rect
              x={xForTh(threshold) - 18}
              y={2}
              width={36}
              height={14}
              rx={4}
              fill="#38bdf8"
            />
            <text
              x={xForTh(threshold)}
              y={12}
              textAnchor="middle"
              fill="#020617"
              fontSize={9}
              fontWeight={700}
              fontFamily="Fira Code, monospace"
            >
              {threshold}
            </text>
          </svg>
        </div>

        {/* Trained In-Browser ML Learned Feature Weights */}
        <div className="rounded-xl border border-violet-500/30 bg-[#0b1120] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
              <BrainCircuit className="h-4 w-4" />
              Live In-Browser ML Classifier (L2 Logistic Regression)
            </div>
            <div className="font-mono text-[10px] text-slate-400">
              Trained on seeds #1–#8 ({mlModel.trainingSamples} samples · 0 overlap with test seeds) in{' '}
              <span className="text-violet-300">{mlModel.trainingTimeMs.toFixed(1)}ms</span> · PR-AUC{' '}
              <span className="text-emerald-300">{(mlEval.prAuc * 100).toFixed(1)}%</span>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {mlModel.featureNames.map((name, idx) => {
              const w = mlModel.weights[idx];
              const maxAbs = Math.max(...mlModel.weights.map(Math.abs), 0.1);
              const pct = Math.min(100, (Math.abs(w) / maxAbs) * 100);
              const isProtective = w < 0;
              return (
                <div key={name} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-300">
                      {ML_FEATURE_LABELS[name as keyof typeof ML_FEATURE_LABELS]}
                    </span>
                    <span className={`font-mono text-[10px] font-semibold tabular-nums ${isProtective ? 'text-emerald-300' : 'text-red-300'}`}>
                      {w >= 0 ? `+${w.toFixed(2)}` : w.toFixed(2)}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full ${isProtective ? 'bg-emerald-500' : 'bg-violet-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Multi-Seed Reproducibility Table */}
        <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Multi-Seed Stress Test (5 Independent Graphs at Threshold {threshold})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="pb-2">Seed</th>
                  <th className="pb-2 text-right">Consortium Prec</th>
                  <th className="pb-2 text-right">Consortium Recall</th>
                  <th className="pb-2 text-right">Siloed Recall</th>
                  <th className="pb-2 text-right">MuleLens Merch FPR</th>
                  <th className="pb-2 text-right">Naive Merch FPR</th>
                  <th className="pb-2 text-right text-violet-300">ML ROC-AUC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                {stressResults.map((r) => (
                  <tr key={r.seed} className={r.seed === dataset.seed ? 'bg-sky-500/8' : undefined}>
                    <td className="py-2 text-slate-200">
                      #{r.seed}
                      {r.seed === dataset.seed && (
                        <span className="ml-1.5 rounded bg-sky-500/20 px-1 py-0.5 text-[9px] text-sky-300">
                          ACTIVE
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-right text-sky-300">{formatPct(r.precision)}</td>
                    <td className="py-2 text-right text-emerald-400">{formatPct(r.recall)}</td>
                    <td className="py-2 text-right text-amber-300">{formatPct(r.siloRecall)}</td>
                    <td className="py-2 text-right text-emerald-300">{formatPct(r.merchantFpr)}</td>
                    <td className="py-2 text-right text-red-300">{formatPct(r.naiveMerchantFpr)}</td>
                    <td className="py-2 text-right text-violet-300">{(r.mlRocAuc * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
