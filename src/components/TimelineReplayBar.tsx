import { Pause, Play, RotateCcw } from 'lucide-react';
import { formatINRCompact, formatSimTime } from '../engine/format';

interface TimelineReplayBarProps {
  tMin: number;
  tMax: number;
  replayTimeMin: number;
  onSeek: (val: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onResetFull: () => void;
  speed: number;
  onSpeedChange: (val: number) => void;
  startEpochMs: number;
  activeTxnCount: number;
  totalTxnCount: number;
  illicitTracedSoFar: number;
}

export function TimelineReplayBar({
  tMin,
  tMax,
  replayTimeMin,
  onSeek,
  isPlaying,
  onTogglePlay,
  onResetFull,
  speed,
  onSpeedChange,
  startEpochMs,
  activeTxnCount,
  totalTxnCount,
  illicitTracedSoFar,
}: TimelineReplayBarProps) {
  return (
    <div className="pointer-events-auto absolute bottom-3 left-1/2 z-20 flex w-[calc(100%-24px)] max-w-2xl -translate-x-1/2 items-center gap-2.5 rounded-xl border border-slate-700/85 bg-[#070d1a]/92 px-3 py-2 shadow-[0_8px_32px_rgba(0,0,0,0.65)] backdrop-blur-md">
      <button
        type="button"
        onClick={onTogglePlay}
        aria-label={isPlaying ? 'Pause replay' : 'Play timeline replay'}
        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40 transition hover:bg-sky-500/30"
      >
        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-0.25" />}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
          <span className="truncate text-sky-300">{formatSimTime(startEpochMs, replayTimeMin)}</span>
          <span className="hidden text-slate-400 sm:inline">
            {activeTxnCount}/{totalTxnCount} txns ·{' '}
            <span className="text-red-300">{formatINRCompact(illicitTracedSoFar)} illicit</span>
          </span>
        </div>
        <input
          type="range"
          min={tMin}
          max={tMax}
          step={5}
          value={replayTimeMin}
          aria-label="Timeline playback position"
          onChange={(e) => onSeek(Number(e.target.value))}
          className="intel-slider w-full"
        />
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {[1, 3, 6].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSpeedChange(s)}
            className={`cursor-pointer rounded px-1.5 py-1 font-mono text-[10px] font-medium transition ${
              speed === s
                ? 'bg-slate-700 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            {s}×
          </button>
        ))}
        <button
          type="button"
          onClick={onResetFull}
          title="Show full 48h window"
          aria-label="Show full 48 hour window"
          className="ml-0.5 cursor-pointer rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
