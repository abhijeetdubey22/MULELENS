import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  Gauge,
  Lock,
  Play,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import type { AnalysisResult, BankId, Dataset } from '../engine/types';
import { runScaleBenchmark } from '../engine/benchmark';
import type { ScaleBenchmarkResult } from '../engine/benchmark';
import { buildConsortiumApiPreview, computeSha256Token } from '../engine/privacy';
import type { ConsortiumRiskPayload } from '../engine/privacy';

interface AppealRecord {
  id: string;
  accountId: string;
  tokenHash: string;
  reason: string;
  status: 'SAFE_LISTED' | 'UNDER_REVIEW';
  createdAt: string;
}

interface ScaleApiLabProps {
  dataset: Dataset;
  analysis: AnalysisResult;
  appeals: AppealRecord[];
  onSubmitAppeal: (accountId: string, tokenHash: string, reason: string) => void;
}

export type { AppealRecord };

export function ScaleApiLab({
  dataset,
  analysis,
  appeals,
  onSubmitAppeal,
}: ScaleApiLabProps) {
  const [txnTarget, setTxnTarget] = useState<number>(10000);
  const [benchResult, setBenchResult] = useState<ScaleBenchmarkResult>(() =>
    runScaleBenchmark(1000, 10000, 2026)
  );
  const [running, setRunning] = useState(false);

  const [selectedAccId, setSelectedAccId] = useState<string>('ML-A1');
  const [queryBank, setQueryBank] = useState<BankId>('SAHYADRI');
  const [apiPayload, setApiPayload] = useState<ConsortiumRiskPayload | null>(null);
  const [copiedApi, setCopiedApi] = useState(false);
  const [appealReason, setAppealReason] = useState('Verified GST retail business with festival sale volume');

  const handleRunBenchmark = (txns = txnTarget) => {
    setRunning(true);
    setTxnTarget(txns);
    window.setTimeout(() => {
      const accounts = txns >= 20000 ? 2000 : txns >= 10000 ? 1000 : 500;
      const res = runScaleBenchmark(accounts, txns, 2026 + txns);
      setBenchResult(res);
      setRunning(false);
    }, 30);
  };

  useEffect(() => {
    let active = true;
    const acc = dataset.accounts.find((a) => a.id === selectedAccId) ?? dataset.accounts[0];
    const score = analysis.scores.get(acc.id);
    if (!acc || !score) return;

    const t0 = performance.now();
    computeSha256Token(acc.id).then((sha) => {
      if (!active) return;
      const dt = Math.max(0.4, performance.now() - t0);
      setApiPayload(buildConsortiumApiPreview(acc, score, queryBank, sha, dt));
    });
    return () => {
      active = false;
    };
  }, [selectedAccId, queryBank, dataset.accounts, analysis.scores]);

  const selectedAcc = dataset.accounts.find((a) => a.id === selectedAccId) ?? dataset.accounts[0];
  const selectedScore = analysis.scores.get(selectedAcc.id);
  const alreadyAppealed = appeals.some((ap) => ap.accountId === selectedAcc.id);

  const handleCopyPayload = async () => {
    if (!apiPayload) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(apiPayload, null, 2));
      setCopiedApi(true);
      setTimeout(() => setCopiedApi(false), 1600);
    } catch {
      // Ignore restricted clipboard
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#020617] p-4 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <div>
          <h1 className="text-lg font-semibold text-white">
            Scale Benchmark, Privacy API & Fairness Governance
          </h1>
          <p className="text-xs text-slate-400">
            Live browser stress-testing, zero-PII SHA-256 consortium API inspection, and erroneous-flag dispute resolution.
          </p>
        </div>

        {/* 1. REAL LIVE 10K-TXN BENCHMARK */}
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-sky-400" />
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  Real Live Throughput Benchmark (Runs Directly On Your Device)
                </h2>
                <p className="text-[11px] text-slate-400">
                  O(V + E) single-pass temporal dwell + 5-bit bank-reach popcount engine
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[5000, 10000, 25000].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={running}
                  onClick={() => handleRunBenchmark(n)}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-medium transition disabled:opacity-50 ${
                    txnTarget === n
                      ? 'border-sky-400/60 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700 bg-[#0f172a] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <Play className="h-3 w-3" />
                  Run {(n / 1000).toFixed(0)}K Txns
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-800 bg-[#070d1a] p-3">
              <div className="text-[11px] text-slate-400">Live Throughput</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                {running ? '...' : benchResult.txnsPerSecond.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-500">transactions / sec (1 thread)</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070d1a] p-3">
              <div className="text-[11px] text-slate-400">Scoring Runtime</div>
              <div className="mt-1 font-mono text-2xl font-bold text-sky-300 tabular-nums">
                {running ? '...' : `${benchResult.scoringMs.toFixed(1)} ms`}
              </div>
              <div className="text-[10px] text-slate-500">
                {benchResult.accountsCount.toLocaleString()} accts · {benchResult.transactionsCount.toLocaleString()} txns
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070d1a] p-3">
              <div className="text-[11px] text-slate-400">Avg / p95 Per Account</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                {running ? '...' : `${benchResult.avgLatencyPerAccountUs.toFixed(1)} µs`}
              </div>
              <div className="text-[10px] text-slate-500">
                p95: {benchResult.p95LatencyPerAccountUs.toFixed(1)} µs
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070d1a] p-3">
              <div className="text-[11px] text-slate-400">Hidden Rings Caught</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
                {running ? '...' : `${benchResult.ringsDetected} / ${benchResult.plantedRings}`}
              </div>
              <div className="text-[10px] text-slate-500">planted inside {benchResult.transactionsCount.toLocaleString()} noise legs</div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-800/80 bg-[#070d1a] px-3 py-2 text-[11px] text-slate-300">
            <Cpu className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span>
              <strong className="text-white">Production Path to 10M UPI Txns/Day:</strong> Single browser thread already exceeds{' '}
              <span className="font-mono text-emerald-300">{benchResult.txnsPerSecond.toLocaleString()} txns/s</span> (~116 txns/s average is 10M/day). Scaling horizontally via Kafka/Flink micro-batches + Memgraph/Neo4j handles national peak surges with sub-100ms API latency.
            </span>
          </div>
        </section>

        {/* 2. DPIP-LITE ZERO-PII API INSPECTOR */}
        <div className="grid gap-4 lg:grid-cols-5">
          <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 lg:col-span-3">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-emerald-400" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                  DPIP-Lite Zero-PII Risk-Check API
                </h2>
              </div>
              <button
                type="button"
                onClick={handleCopyPayload}
                className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-[#0f172a] px-2 py-1 text-[10px] font-medium text-slate-200 hover:bg-slate-800"
              >
                {copiedApi ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                {copiedApi ? 'Copied JSON' : 'Copy JSON'}
              </button>
            </div>

            <div className="mb-3 flex flex-wrap gap-2">
              <select
                value={selectedAccId}
                onChange={(e) => setSelectedAccId(e.target.value)}
                aria-label="Account to query"
                className="cursor-pointer rounded-lg border border-slate-700 bg-[#070d1a] px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-400"
              >
                {dataset.accounts.slice(0, 26).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label} ({a.bankId})
                  </option>
                ))}
              </select>
              <select
                value={queryBank}
                onChange={(e) => setQueryBank(e.target.value as BankId)}
                aria-label="Querying institution"
                className="cursor-pointer rounded-lg border border-slate-700 bg-[#070d1a] px-2.5 py-1.5 text-xs text-sky-200 outline-none focus:border-sky-400"
              >
                {dataset.banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    Queried by {b.shortName}
                  </option>
                ))}
              </select>
            </div>

            <pre className="max-h-72 overflow-auto rounded-lg border border-slate-800 bg-[#020617] p-3 font-mono text-[11px] leading-relaxed text-sky-100">
              {apiPayload ? JSON.stringify(apiPayload, null, 2) : 'Computing Web Crypto SHA-256 digest...'}
            </pre>
            <p className="mt-2 flex items-center gap-1.5 text-[10px] text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Prototype Web Crypto SHA-256 pseudonymised alias (no names/PAN/balances). Note: under DPDP, hashes remain personal data — prod upgrades to HSM-keyed HMAC + PSI.
            </p>
          </section>

          {/* 3. ERRONEOUS-FLAG APPEAL & GOVERNANCE QUEUE */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 lg:col-span-2">
            <div className="mb-3 flex items-center gap-2">
              <Scale className="h-4 w-4 text-amber-400" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                Dispute & Flag-Correction Queue
              </h2>
            </div>
            <p className="mb-3 text-[11px] text-slate-400">
              Real banks need a fair path to reverse erroneous freezes. File a simulated merchant dispute below to log an auditable override.
            </p>

            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#070d1a] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-100">{selectedAcc.label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    alreadyAppealed
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : selectedScore?.flaggedByGraph
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {alreadyAppealed ? 'APPEALED' : selectedScore?.flaggedByGraph ? 'FLAGGED' : 'CLEAR'}
                </span>
              </div>
              <input
                type="text"
                value={appealReason}
                onChange={(e) => setAppealReason(e.target.value)}
                aria-label="Dispute justification"
                placeholder="Reason for manual review..."
                className="w-full rounded border border-slate-700 bg-[#0b1120] px-2.5 py-1.5 text-[11px] text-slate-100 outline-none focus:border-sky-400"
              />
              <button
                type="button"
                disabled={alreadyAppealed || !appealReason.trim()}
                onClick={() => onSubmitAppeal(selectedAcc.id, selectedAcc.tokenHash, appealReason.trim())}
                className="w-full cursor-pointer rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-400/40 transition hover:bg-amber-500/30 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {alreadyAppealed ? 'Dispute Logged in Audit Trail' : 'File Dispute / Request Safe-List'}
              </button>
            </div>

            <div className="mt-3 space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Audit Log ({appeals.length})
              </div>
              {appeals.length === 0 ? (
                <p className="text-[11px] text-slate-500">No disputes filed yet in this session.</p>
              ) : (
                appeals.map((ap) => (
                  <div key={ap.id} className="rounded-lg border border-slate-800 bg-[#070d1a] px-2.5 py-2 text-[10px]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-sky-300">{ap.tokenHash}</span>
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                        {ap.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-300">{ap.reason}</p>
                    <p className="mt-0.5 font-mono text-[9px] text-slate-500">{ap.createdAt}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
