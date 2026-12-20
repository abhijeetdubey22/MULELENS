import { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import type { Account, AnalysisResult, Dataset } from '../engine/types';
import { formatDwell, formatINR, formatSimTime } from '../engine/format';

interface LedgerViewProps {
  dataset: Dataset;
  analysis: AnalysisResult;
  onSelectAccountAndOpenGraph: (accountId: string) => void;
}

export function LedgerView({
  dataset,
  analysis,
  onSelectAccountAndOpenGraph,
}: LedgerViewProps) {
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'crossbank' | 'flagged'>('all');

  const accMap = useMemo(() => {
    const m = new Map<string, Account>();
    for (const a of dataset.accounts) m.set(a.id, a);
    return m;
  }, [dataset.accounts]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return analysis.visibleTransactions
      .filter((tx) => {
        const from = accMap.get(tx.from);
        const to = accMap.get(tx.to);
        if (!from || !to) return false;
        const cross = from.bankId !== to.bankId;
        const flagged = Boolean(
          analysis.scores.get(tx.from)?.flaggedByGraph ||
            analysis.scores.get(tx.to)?.flaggedByGraph
        );
        if (filterMode === 'crossbank' && !cross) return false;
        if (filterMode === 'flagged' && !flagged) return false;
        if (!q) return true;
        return (
          tx.id.toLowerCase().includes(q) ||
          from.label.toLowerCase().includes(q) ||
          to.label.toLowerCase().includes(q) ||
          from.tokenHash.toLowerCase().includes(q) ||
          to.tokenHash.toLowerCase().includes(q) ||
          tx.channel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.timestampMin - a.timestampMin);
  }, [analysis.visibleTransactions, analysis.scores, accMap, query, filterMode]);

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#020617] p-4 sm:p-5">
      <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-semibold text-slate-50">
              Tokenized Transaction Ledger
            </h1>
            <p className="text-xs text-slate-400">
              Showing {rows.length} of {analysis.visibleTransactions.length} visible legs ({analysis.visibilityMode === 'consortium' ? 'Cross-Bank Consortium' : `${analysis.siloBankId} Silo`})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ID, token, account..."
                className="w-56 rounded-lg border border-slate-700 bg-[#0b1120] py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-sky-500"
              />
            </div>
            <div className="flex rounded-lg border border-slate-800 bg-[#0b1120] p-0.5 text-xs">
              {[
                { id: 'all' as const, label: 'All' },
                { id: 'crossbank' as const, label: 'Cross-Bank' },
                { id: 'flagged' as const, label: 'Flagged' },
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setFilterMode(btn.id)}
                  className={`cursor-pointer rounded px-2.5 py-1 text-[11px] font-medium transition ${
                    filterMode === btn.id
                      ? 'bg-slate-800 text-slate-50'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-auto rounded-xl border border-slate-800 bg-[#0b1120]">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-800 bg-[#070d1a] text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-3 py-2.5">Txn ID</th>
                <th className="px-3 py-2.5">Time (IST)</th>
                <th className="px-3 py-2.5">From → To (Hashed Alias)</th>
                <th className="px-3 py-2.5">Banks</th>
                <th className="px-3 py-2.5">Channel</th>
                <th className="px-3 py-2.5 text-right">Dwell</th>
                <th className="px-3 py-2.5 text-right">Amount</th>
                <th className="px-3 py-2.5 text-right">Graph Signal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-xs text-slate-400">
                    No matching transactions in the current visibility view or filter.
                  </td>
                </tr>
              ) : (
                rows.slice(0, 180).map((tx) => {
                const from = accMap.get(tx.from)!;
                const to = accMap.get(tx.to)!;
                const cross = from.bankId !== to.bankId;
                const maxScore = Math.max(
                  analysis.scores.get(tx.from)?.score ?? 0,
                  analysis.scores.get(tx.to)?.score ?? 0
                );
                const flagged = maxScore >= analysis.threshold;
                const dwell = analysis.edgeDwellMap.get(tx.id) ?? null;

                return (
                  <tr
                    key={tx.id}
                    className={`transition hover:bg-slate-800/40 ${flagged ? 'bg-red-500/4' : ''}`}
                  >
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-400">{tx.id}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-300 tabular-nums">
                      {formatSimTime(dataset.startEpochMs, tx.timestampMin)}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectAccountAndOpenGraph(from.id)}
                          className="cursor-pointer font-medium text-sky-300 hover:underline"
                        >
                          {from.label}
                        </button>
                        <ArrowRight className="h-3 w-3 shrink-0 text-slate-500" />
                        <button
                          type="button"
                          onClick={() => onSelectAccountAndOpenGraph(to.id)}
                          className="cursor-pointer font-medium text-sky-300 hover:underline"
                        >
                          {to.label}
                        </button>
                      </div>
                      <div className="font-mono text-[9.5px] text-slate-500">
                        {from.tokenHash} → {to.tokenHash}
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                          cross
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {cross ? `${from.bankId}→${to.bankId}` : from.bankId}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[10px] text-slate-300">
                      {tx.channel}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-[11px] tabular-nums">
                      <span className={dwell !== null && dwell <= 15 ? 'text-red-300 font-semibold' : 'text-slate-400'}>
                        {formatDwell(dwell)}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-[11px] font-semibold text-slate-100 tabular-nums">
                      {formatINR(tx.amount)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                          flagged
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {flagged ? `RISK ${maxScore}` : 'CLEAR'}
                      </span>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
