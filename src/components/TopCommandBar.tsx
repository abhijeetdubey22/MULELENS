import {
  Activity,
  EyeOff,
  FileSpreadsheet,
  Gauge,
  GitFork,
  Layers,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react';
import type { BankId, BankMeta, VisibilityMode } from '../engine/types';

export type ActiveTab = 'graph' | 'eval' | 'scale' | 'ledger';

interface TopCommandBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  visibilityMode: VisibilityMode;
  onVisibilityChange: (mode: VisibilityMode) => void;
  siloBankId: BankId;
  onSiloBankChange: (bankId: BankId) => void;
  banks: BankMeta[];
  siloRecallGap: number;
  flaggedCount: number;
  onStartTour: () => void;
  tourActive: boolean;
}

export function TopCommandBar({
  activeTab,
  onTabChange,
  visibilityMode,
  onVisibilityChange,
  siloBankId,
  onSiloBankChange,
  banks,
  siloRecallGap,
  flaggedCount,
  onStartTour,
  tourActive,
}: TopCommandBarProps) {
  const isConsortium = visibilityMode === 'consortium';

  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#070d1a] px-3 py-2 sm:px-4">
      {/* Brand */}
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-400/40 bg-sky-500/12">
          <GitFork className="h-4 w-4 text-sky-400" />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-white">MuleLens</span>
            <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-300">
              DEMO DATA
            </span>
          </div>
          <p className="text-[11px] text-slate-400">Catches fraud rings · Keeps shops safe</p>
        </div>
      </div>

      {/* The 1 Big Story Switch */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          className="flex items-center rounded-lg border border-slate-700 bg-[#0b1120] p-0.5"
          role="group"
          aria-label="Bank visibility mode"
        >
          <button
            type="button"
            onClick={() => onVisibilityChange('siloed')}
            className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              !isConsortium
                ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/45'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span>1 Bank Only (Blind)</span>
          </button>
          <button
            type="button"
            onClick={() => onVisibilityChange('consortium')}
            className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              isConsortium
                ? 'bg-sky-500/20 text-sky-100 ring-1 ring-sky-400/45'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>All 5 Banks Shared</span>
            {siloRecallGap > 0.05 && (
              <span className="hidden rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 tabular-nums sm:inline">
                +{Math.round(siloRecallGap * 100)}%
              </span>
            )}
          </button>
        </div>

        {!isConsortium && (
          <select
            value={siloBankId}
            onChange={(e) => onSiloBankChange(e.target.value as BankId)}
            aria-label="Select bank view"
            className="cursor-pointer rounded-lg border border-amber-500/40 bg-[#0b1120] px-2.5 py-1.5 text-xs text-amber-200 outline-none"
          >
            {banks.map((b) => (
              <option key={b.id} value={b.id} className="bg-[#0b1120] text-slate-100">
                {b.shortName} Only
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Tabs + Tour */}
      <div className="flex items-center gap-2">
        <nav className="flex items-center rounded-lg border border-slate-800 bg-[#0b1120] p-0.5" aria-label="Views">
          {[
            { id: 'graph' as const, label: 'Graph', icon: Layers },
            { id: 'eval' as const, label: 'Proof & ML', icon: Activity },
            { id: 'scale' as const, label: 'API & Scale', icon: Gauge },
            { id: 'ledger' as const, label: 'List', icon: FileSpreadsheet },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  active ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.id === 'graph' && flaggedCount > 0 && (
                  <span className="rounded-full bg-red-500/20 px-1.5 font-mono text-[10px] font-bold text-red-300 tabular-nums">
                    {flaggedCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onStartTour}
          className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
            tourActive
              ? 'border-sky-400 bg-sky-500/20 text-sky-100'
              : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
          }`}
        >
          <PlayCircle className="h-3.5 w-3.5" />
          <span>Start Demo</span>
        </button>
      </div>
    </header>
  );
}
