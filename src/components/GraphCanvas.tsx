import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent, WheelEvent } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Maximize2,
  Minus,
  Plus,
} from 'lucide-react';
import type {
  Account,
  AnalysisResult,
  Dataset,
  FreezeSimulation,
  Transaction,
} from '../engine/types';
import { BANK_BOXES, CANVAS_H, CANVAS_W } from '../engine/generator';
import { formatDwell, formatINRCompact } from '../engine/format';

interface GraphCanvasProps {
  dataset: Dataset;
  analysis: AnalysisResult;
  selectedAccountId: string | null;
  onSelectAccount: (accountId: string | null) => void;
  selectedCaseId: string | null;
  showBackgroundUsers: boolean;
  onToggleBackgroundUsers: () => void;
  replayTimeMin: number;
  isReplaying: boolean;
  frozenNodeId: string | null;
  freezeSim: FreezeSimulation | null;
  nodePositions: Record<string, { x: number; y: number }>;
  onMoveNode: (accountId: string, x: number, y: number) => void;
  tourActive?: boolean;
}

function shapePathForRole(role: Account['role'], r: number): string {
  switch (role) {
    case 'merchant': {
      const pts: string[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        pts.push(`${(Math.cos(a) * r * 1.14).toFixed(1)},${(Math.sin(a) * r * 1.14).toFixed(1)}`);
      }
      return `M ${pts.join(' L ')} Z`;
    }
    case 'cashout': {
      const d = r * 1.24;
      return `M 0,${-d} L ${d},0 L 0,${d} L ${-d},0 Z`;
    }
    case 'payroll':
    case 'escrow': {
      const s = r * 0.96;
      return `M ${-s},${-s} L ${s},${-s} L ${s},${s} L ${-s},${s} Z`;
    }
    case 'victim': {
      const t = r * 1.2;
      return `M 0,${-t} L ${t * 0.98},${t * 0.78} L ${-t * 0.98},${t * 0.78} Z`;
    }
    default:
      return '';
  }
}

function colorsFor(acc: Account, riskTier: string | undefined, frozen: boolean) {
  if (frozen) return { fill: '#082f49', stroke: '#38bdf8', text: '#e0f2fe', glow: 'url(#glow-blue)' };
  if (acc.role === 'victim') return { fill: '#431407', stroke: '#fb923c', text: '#ffedd5', glow: 'url(#glow-amber)' };
  if (riskTier === 'critical') return { fill: '#450a0a', stroke: '#ef4444', text: '#fee2e2', glow: 'url(#glow-red)' };
  if (riskTier === 'elevated') return { fill: '#451a03', stroke: '#f59e0b', text: '#fef3c7', glow: 'url(#glow-amber)' };
  if (acc.isBenignHub) return { fill: '#052e16', stroke: '#22c55e', text: '#dcfce7', glow: 'url(#glow-green)' };
  return { fill: '#0f172a', stroke: '#475569', text: '#cbd5e1', glow: undefined };
}

function quadPoint(
  t: number,
  sx: number,
  sy: number,
  cx: number,
  cy: number,
  ex: number,
  ey: number
) {
  const mt = 1 - t;
  return {
    x: mt * mt * sx + 2 * mt * t * cx + t * t * ex,
    y: mt * mt * sy + 2 * mt * t * cy + t * t * ey,
  };
}

export function GraphCanvas({
  dataset,
  analysis,
  selectedAccountId,
  onSelectAccount,
  selectedCaseId,
  showBackgroundUsers,
  onToggleBackgroundUsers,
  replayTimeMin,
  isReplaying,
  frozenNodeId,
  freezeSim,
  nodePositions,
  onMoveNode,
  tourActive = false,
}: GraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [panning, setPanning] = useState<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const accMap = useMemo(() => {
    const m = new Map<string, Account>();
    for (const a of dataset.accounts) m.set(a.id, a);
    return m;
  }, [dataset.accounts]);

  const getPos = (acc: Account) => nodePositions[acc.id] ?? { x: acc.x, y: acc.y };

  // Spotlight determines which nodes & edges are foregrounded cleanly
  const focusIds = useMemo(() => {
    if (selectedCaseId === '__ALL_RINGS__') {
      const s = new Set<string>();
      for (const a of dataset.accounts) {
        if (a.isGroundTruthMule || a.role === 'victim' || a.isBenignHub) s.add(a.id);
      }
      for (const tx of analysis.visibleTransactions) {
        if (tx.isIllicit) {
          s.add(tx.from);
          s.add(tx.to);
        }
      }
      return s;
    }
    if (selectedCaseId) {
      const s = new Set<string>();
      for (const a of dataset.accounts) {
        if (a.caseId === selectedCaseId) s.add(a.id);
      }
      for (const tx of analysis.visibleTransactions) {
        if (tx.caseId === selectedCaseId) {
          s.add(tx.from);
          s.add(tx.to);
        }
      }
      // Keep Surya Kirana visible gently for safe-vs-fraud contrast
      if (selectedCaseId.startsWith('RING-')) {
        s.add('HUB-SURYA');
      }
      return s;
    }
    return null;
  }, [selectedCaseId, dataset.accounts, analysis.visibleTransactions]);

  // Visible accounts: clean decluttering hides background noise until requested
  const visibleAccounts = useMemo(() => {
    if (showBackgroundUsers) return dataset.accounts;
    return dataset.accounts.filter((a) => {
      if (focusIds && focusIds.has(a.id)) return true;
      if (a.isGroundTruthMule || a.isBenignHub || a.role === 'victim') return true;
      if (selectedCaseId && selectedCaseId.startsWith('SHIELD-')) {
        return analysis.visibleTransactions.some(
          (tx) =>
            (tx.from === a.id && focusIds?.has(tx.to)) ||
            (tx.to === a.id && focusIds?.has(tx.from))
        );
      }
      return false;
    });
  }, [dataset.accounts, showBackgroundUsers, focusIds, selectedCaseId, analysis.visibleTransactions]);

  const visibleIdSet = useMemo(() => new Set(visibleAccounts.map((a) => a.id)), [visibleAccounts]);

  // Grouped directed edges with smart obstacle-aware curve control points
  const edgeData = useMemo(() => {
    const byTime = analysis.visibleTransactions.filter(
      (t) =>
        t.timestampMin <= replayTimeMin &&
        visibleIdSet.has(t.from) &&
        visibleIdSet.has(t.to)
    );
    const grouped = new Map<
      string,
      {
        key: string;
        from: string;
        to: string;
        txs: Transaction[];
        totalAmount: number;
        hasIllicit: boolean;
        caseId: string | null;
        isCrossBank: boolean;
        isBlocked: boolean;
        firstMin: number;
        latestMin: number;
        minDwell: number | null;
      }
    >();

    for (const tx of byTime) {
      const fromAcc = accMap.get(tx.from);
      const toAcc = accMap.get(tx.to);
      if (!fromAcc || !toAcc) continue;
      const key = `${tx.from}->${tx.to}`;
      const dwell = analysis.edgeDwellMap.get(tx.id) ?? null;
      const blocked = freezeSim?.blockedTxIds.has(tx.id) ?? false;
      const ex = grouped.get(key);
      if (ex) {
        ex.txs.push(tx);
        ex.totalAmount += tx.amount;
        if (tx.isIllicit) ex.hasIllicit = true;
        if (blocked) ex.isBlocked = true;
        ex.firstMin = Math.min(ex.firstMin, tx.timestampMin);
        ex.latestMin = Math.max(ex.latestMin, tx.timestampMin);
        if (dwell !== null) ex.minDwell = ex.minDwell === null ? dwell : Math.min(ex.minDwell, dwell);
      } else {
        grouped.set(key, {
          key,
          from: tx.from,
          to: tx.to,
          txs: [tx],
          totalAmount: tx.amount,
          hasIllicit: tx.isIllicit,
          caseId: tx.caseId,
          isCrossBank: fromAcc.bankId !== toAcc.bankId,
          isBlocked: blocked,
          firstMin: tx.timestampMin,
          latestMin: tx.timestampMin,
          minDwell: dwell,
        });
      }
    }

    // Build exact geometry + curve repulsion away from unrelated hero nodes!
    const computed = [...grouped.values()]
      .sort((a, b) => a.firstMin - b.firstMin)
      .map((e) => {
        const a = accMap.get(e.from)!;
        const b = accMap.get(e.to)!;
        const pa = nodePositions[a.id] ?? { x: a.x, y: a.y };
        const pb = nodePositions[b.id] ?? { x: b.x, y: b.y };
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = -dy / dist;
        const ny = dx / dist;

        const baseCurve = e.isCrossBank ? 26 : 16;
        // Test +baseCurve and -baseCurve (plus deeper arch for long cross-bank spans)
        const candidates =
          dist > 340
            ? [baseCurve, -baseCurve, baseCurve + 42, -(baseCurve + 42)]
            : [baseCurve, -baseCurve];

        const trimStart = a.isBenignHub ? 20 : 18;
        const trimEnd = b.isBenignHub ? 22 : 21;
        const sx = pa.x + (dx / dist) * trimStart;
        const sy = pa.y + (dy / dist) * trimStart;
        const ex = pb.x - (dx / dist) * trimEnd;
        const ey = pb.y - (dy / dist) * trimEnd;

        const obstacles = visibleAccounts.filter(
          (o) =>
            o.id !== a.id &&
            o.id !== b.id &&
            (o.isGroundTruthMule || o.isBenignHub || o.role === 'victim')
        );

        let bestCx = (pa.x + pb.x) / 2 + nx * baseCurve;
        let bestCy = (pa.y + pb.y) / 2 + ny * baseCurve;
        let bestScore = -Infinity;

        for (const cAmt of candidates) {
          const cx = (pa.x + pb.x) / 2 + nx * cAmt;
          const cy = (pa.y + pb.y) / 2 + ny * cAmt;
          let minClearance = 9999;
          for (const tSample of [0.25, 0.5, 0.75]) {
            const pt = quadPoint(tSample, sx, sy, cx, cy, ex, ey);
            for (const o of obstacles) {
              const op = nodePositions[o.id] ?? { x: o.x, y: o.y };
              const d = Math.hypot(pt.x - op.x, pt.y - op.y);
              if (d < minClearance) minClearance = d;
            }
          }
          // Prefer keeping curve comfortably inside canvas bounds too
          const mid = quadPoint(0.5, sx, sy, cx, cy, ex, ey);
          const inBoundsPenalty = mid.y < 60 || mid.y > CANVAS_H - 24 ? -80 : 0;
          const score = minClearance + inBoundsPenalty - Math.abs(cAmt) * 0.12;
          if (score > bestScore) {
            bestScore = score;
            bestCx = cx;
            bestCy = cy;
          }
        }

        const pathD = `M ${sx.toFixed(1)},${sy.toFixed(1)} Q ${bestCx.toFixed(1)},${bestCy.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`;
        return { ...e, sx, sy, cx: bestCx, cy: bestCy, ex, ey, pathD, dist };
      });

    return computed;
  }, [analysis.visibleTransactions, analysis.edgeDwellMap, replayTimeMin, visibleIdSet, accMap, freezeSim, nodePositions, visibleAccounts]);

  // Numbered step order & non-overlapping pill coordinates for the active spotlight ring
  const pillMap = useMemo(() => {
    const m = new Map<string, { x: number; y: number; step: number }>();
    if (!selectedCaseId || selectedCaseId.startsWith('SHIELD-') || selectedCaseId === '__ALL_RINGS__') {
      return m;
    }
    const placed: { x: number; y: number }[] = [];
    let step = 1;
    for (const e of edgeData) {
      if (e.caseId !== selectedCaseId) continue;
      // Pick the t along the curve with least overlap against already-placed pills & nodes
      let bestPos = quadPoint(0.5, e.sx, e.sy, e.cx, e.cy, e.ex, e.ey);
      let bestClear = -1;
      for (const t of [0.5, 0.36, 0.64, 0.28, 0.72]) {
        const pt = quadPoint(t, e.sx, e.sy, e.cx, e.cy, e.ex, e.ey);
        let minD = 999;
        for (const prev of placed) {
          const d = Math.hypot(pt.x - prev.x, (pt.y - prev.y) * 2.2);
          if (d < minD) minD = d;
        }
        for (const a of visibleAccounts) {
          const ap = nodePositions[a.id] ?? { x: a.x, y: a.y };
          const d = Math.hypot(pt.x - ap.x, pt.y - ap.y);
          if (d < minD) minD = d;
        }
        if (minD > bestClear) {
          bestClear = minD;
          bestPos = pt;
        }
      }
      placed.push(bestPos);
      m.set(e.key, { x: bestPos.x, y: bestPos.y, step: step++ });
    }
    return m;
  }, [edgeData, selectedCaseId, visibleAccounts, nodePositions]);

  // Smart label placement: avoid colliding with any nearby node (flip above vs below)
  const labelSideMap = useMemo(() => {
    const m = new Map<string, 'top' | 'bottom'>();
    for (const acc of visibleAccounts) {
      const p = nodePositions[acc.id] ?? { x: acc.x, y: acc.y };
      const box = BANK_BOXES[acc.bankId];
      if (p.y > box.y + box.h - 44) {
        m.set(acc.id, 'top');
        continue;
      }
      const blockedBelow = visibleAccounts.some((o) => {
        if (o.id === acc.id) return false;
        const op = nodePositions[o.id] ?? { x: o.x, y: o.y };
        return Math.abs(op.x - p.x) < 62 && op.y > p.y && op.y - p.y < 52;
      });
      m.set(acc.id, blockedBelow ? 'top' : 'bottom');
    }
    return m;
  }, [visibleAccounts, nodePositions]);

  const toSvgCoords = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    const sx = (clientX - rect.left) / rect.width;
    const sy = (clientY - rect.top) / rect.height;
    const vw = CANVAS_W / zoom;
    const vh = CANVAS_H / zoom;
    const ox = (CANVAS_W - vw) / 2 - pan.x;
    const oy = (CANVAS_H - vh) / 2 - pan.y;
    return { x: ox + sx * vw, y: oy + sy * vh };
  };

  const handleWheel = (e: WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    setZoom((z) => Math.max(0.8, Math.min(2.2, z * (e.deltaY < 0 ? 1.1 : 0.91))));
  };

  const handlePointerDownCanvas = (e: PointerEvent<SVGSVGElement>) => {
    if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg') === 'true') {
      setPanning({ startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y });
    }
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (draggingNodeId) {
      const pt = toSvgCoords(e.clientX, e.clientY);
      const acc = accMap.get(draggingNodeId);
      if (!acc) return;
      const box = BANK_BOXES[acc.bankId];
      onMoveNode(
        draggingNodeId,
        Math.max(box.x + 26, Math.min(box.x + box.w - 26, pt.x)),
        Math.max(box.y + 60, Math.min(box.y + box.h - 26, pt.y))
      );
      return;
    }
    if (panning) {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const scale = CANVAS_W / zoom / rect.width;
      setPan({
        x: panning.origX + (e.clientX - panning.startX) * scale,
        y: panning.origY + (e.clientY - panning.startY) * scale,
      });
    }
  };

  const handlePointerUp = () => {
    setDraggingNodeId(null);
    setPanning(null);
  };

  const vw = CANVAS_W / zoom;
  const vh = CANVAS_H / zoom;
  const vbX = (CANVAS_W - vw) / 2 - pan.x;
  const vbY = (CANVAS_H - vh) / 2 - pan.y;

  const hoveredAcc = hoveredId ? accMap.get(hoveredId) : null;
  const hoveredScore = hoveredId ? analysis.scores.get(hoveredId) : null;

  return (
    <div className="graph-grid-bg relative flex h-full w-full flex-col overflow-hidden select-none">
      {/* Clean Top Canvas Legend & Controls Strip */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 bg-[#040914]/92 px-3 py-1.5 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-red-400 bg-red-950 shadow-[0_0_6px_rgba(239,68,68,0.65)]" />
            Mule (High Risk)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-emerald-400 bg-emerald-950 shadow-[0_0_6px_rgba(34,197,94,0.55)]" />
            Safe Shop / Hub
          </span>
          <span className="hidden items-center gap-1.5 sm:flex">
            <span className="inline-block h-2.5 w-2.5 rotate-45 border-2 border-red-400 bg-red-950" />
            ATM Exit
          </span>
          <span className="hidden items-center gap-1.5 md:flex">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-orange-400 bg-orange-950" />
            Victim
          </span>
          <span className="hidden items-center gap-1.5 text-red-300 lg:flex">
            <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-red-400" />
            Live Money Flow
          </span>
          {frozenNodeId && (
            <span className="flex items-center gap-1.5 font-medium text-sky-300">
              <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-sky-400" />
              Frozen Cut
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleBackgroundUsers}
            className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition ${
              showBackgroundUsers
                ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                : 'border-slate-700/80 bg-[#0b1120] text-slate-300 hover:border-slate-500'
            }`}
          >
            {showBackgroundUsers ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            <span>{showBackgroundUsers ? 'All Users Shown' : 'Show All 25 Users'}</span>
          </button>

          <div className="flex items-center rounded-md border border-slate-700/80 bg-[#0b1120] p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.8, z * 0.9))}
              aria-label="Zoom out"
              className="cursor-pointer rounded p-1 text-slate-300 hover:bg-slate-800"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, z * 1.12))}
              aria-label="Zoom in"
              className="cursor-pointer rounded p-1 text-slate-300 hover:bg-slate-800"
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset zoom"
              className="cursor-pointer rounded p-1 text-slate-300 hover:bg-slate-800"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Live SVG Graph */}
      <div className="relative min-h-0 flex-1">
        {!tourActive && analysis.visibilityMode === 'siloed' && (
          <div className="pointer-events-none absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-400/50 bg-[#231602]/95 px-4 py-1.5 shadow-xl backdrop-blur-md">
            <Lock className="h-3.5 w-3.5 text-amber-400" />
            <span className="whitespace-nowrap text-xs font-medium text-amber-100">
              {analysis.siloBankId} Bank View Only — Other 4 banks are hidden!
            </span>
          </div>
        )}

        <svg
          ref={svgRef}
          viewBox={`${vbX} ${vbY} ${vw} ${vh}`}
          preserveAspectRatio="xMidYMid meet"
          className={`h-full w-full ${panning ? 'cursor-grabbing' : 'cursor-grab'}`}
          onWheel={handleWheel}
          onPointerDown={handlePointerDownCanvas}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onClick={(e) => {
            if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg') === 'true') {
              onSelectAccount(null);
            }
          }}
        >
          <defs>
            {/* Arrowheads */}
            <marker id="arr-dim" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="rgba(148,163,184,0.45)" />
            </marker>
            <marker id="arr-red" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444" />
            </marker>
            <marker id="arr-green" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
              <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#22c55e" />
            </marker>
            <marker id="arr-blue" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
            </marker>

            {/* Real-time tactical glow filters */}
            <filter id="glow-red" x="-45%" y="-45%" width="190%" height="190%">
              <feGaussianBlur stdDeviation="3.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-green" x="-45%" y="-45%" width="190%" height="190%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-blue" x="-45%" y="-45%" width="190%" height="190%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="glow-amber" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <rect data-bg="true" x={-400} y={-400} width={CANVAS_W + 800} height={CANVAS_H + 800} fill="transparent" />

          {/* 5 Strictly Disjoint Bank Territory Cards */}
          <g data-bg="true">
            {dataset.banks.map((bank) => {
              const box = BANK_BOXES[bank.id];
              const lockedOut = analysis.visibilityMode === 'siloed' && bank.id !== analysis.siloBankId;
              return (
                <g key={bank.id} data-bg="true" style={{ transition: 'opacity 250ms ease' }} opacity={lockedOut ? 0.34 : 1}>
                  <rect
                    data-bg="true"
                    x={box.x}
                    y={box.y}
                    width={box.w}
                    height={box.h}
                    rx={18}
                    fill={lockedOut ? 'rgba(15, 23, 42, 0.55)' : bank.bgTint}
                    stroke={lockedOut ? 'rgba(100, 116, 139, 0.45)' : bank.borderTint}
                    strokeWidth={lockedOut ? 1.8 : 1.5}
                    strokeDasharray={lockedOut ? '8 6' : undefined}
                  />
                  <path
                    data-bg="true"
                    d={`M ${box.x + 18},${box.y} H ${box.x + box.w - 18} Q ${box.x + box.w},${box.y} ${box.x + box.w},${box.y + 18} V ${box.y + 38} H ${box.x} V ${box.y + 18} Q ${box.x},${box.y} ${box.x + 18},${box.y} Z`}
                    fill={lockedOut ? 'rgba(15,23,42,0.7)' : 'rgba(2,6,23,0.52)'}
                  />
                  <line
                    data-bg="true"
                    x1={box.x}
                    y1={box.y + 38}
                    x2={box.x + box.w}
                    y2={box.y + 38}
                    stroke={lockedOut ? 'rgba(100,116,139,0.28)' : bank.borderTint}
                    strokeWidth={1}
                  />
                  <circle cx={box.x + 18} cy={box.y + 19} r={4.5} fill={lockedOut ? '#64748b' : bank.color} />
                  <text
                    x={box.x + 30}
                    y={box.y + 23.5}
                    fill={lockedOut ? '#94a3b8' : '#f1f5f9'}
                    fontSize={13}
                    fontWeight={600}
                    fontFamily="Fira Sans, sans-serif"
                  >
                    {bank.name}
                  </text>
                  {lockedOut && (
                    <text
                      x={box.x + box.w - 14}
                      y={box.y + 23}
                      textAnchor="end"
                      fill="#fbbf24"
                      fontSize={11}
                      fontWeight={600}
                      fontFamily="Fira Code, monospace"
                    >
                      LOCKED
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {/* Animated Directed Connections & Live Money Pulses */}
          <g>
            {edgeData.map((e, idx) => {
              const a = accMap.get(e.from);
              const b = accMap.get(e.to);
              if (!a || !b) return null;

              const sa = analysis.scores.get(e.from);
              const sb = analysis.scores.get(e.to);
              const isSpotlightEdge = selectedCaseId && e.caseId === selectedCaseId;
              const isIllicitEdge = e.hasIllicit || Boolean(sa?.flaggedByGraph && sb?.flaggedByGraph);
              const isSafeHubEdge = !isIllicitEdge && (a.isBenignHub || b.isBenignHub);

              const inFocus =
                !selectedCaseId || selectedCaseId === '__ALL_RINGS__'
                  ? true
                  : isSpotlightEdge || (selectedCaseId.startsWith('SHIELD-') && (focusIds?.has(e.from) || focusIds?.has(e.to)));

              let stroke = 'rgba(148, 163, 184, 0.24)';
              let width = 1.4;
              let marker = 'url(#arr-dim)';
              let dash: string | undefined;

              if (e.isBlocked) {
                stroke = '#38bdf8';
                width = 3;
                marker = 'url(#arr-blue)';
                dash = '6 6';
              } else if (isIllicitEdge && inFocus) {
                stroke = '#ef4444';
                width = isSpotlightEdge ? 3.2 : 2.3;
                marker = 'url(#arr-red)';
                dash = '9 5'; // Classic animated flowing fraud stream!
              } else if (isSafeHubEdge && inFocus) {
                stroke = 'rgba(34, 197, 94, 0.72)';
                width = 2;
                marker = 'url(#arr-green)';
              }

              const shouldAnimateFlow = !reducedMotion && inFocus && isIllicitEdge && !e.isBlocked;
              const particleDur = `${Math.max(1.4, Math.min(3.4, e.dist / 120)).toFixed(2)}s`;
              const particleDelay = `-${((idx * 0.37) % 1.8).toFixed(2)}s`;
              const pill = pillMap.get(e.key);
              const showPill = Boolean(pill && analysis.visibilityMode === 'consortium');

              // Also add replay flash pulse right when a transaction fires!
              const replayActiveNow = isReplaying && replayTimeMin - e.latestMin <= 24 && replayTimeMin - e.latestMin >= 0;
              const mid = quadPoint(0.5, e.sx, e.sy, e.cx, e.cy, e.ex, e.ey);

              return (
                <g key={e.key} opacity={inFocus ? 1 : 0.14}>
                  {/* Soft ambient neon track underneath active red fraud paths */}
                  {inFocus && isIllicitEdge && !e.isBlocked && (
                    <path
                      d={e.pathD}
                      fill="none"
                      stroke="rgba(239, 68, 68, 0.24)"
                      strokeWidth={width + 5}
                      strokeLinecap="round"
                    />
                  )}
                  {inFocus && e.isBlocked && (
                    <path
                      d={e.pathD}
                      fill="none"
                      stroke="rgba(56, 189, 248, 0.2)"
                      strokeWidth={width + 4}
                      strokeLinecap="round"
                    />
                  )}

                  {/* Main Directed Flowing Curve */}
                  <path
                    d={e.pathD}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={replayActiveNow ? width + 1.4 : width}
                    strokeDasharray={dash}
                    strokeLinecap="round"
                    markerEnd={marker}
                    className={shouldAnimateFlow ? 'edge-flow-active' : undefined}
                  />

                  {/* Moving glowing money pulse packet physically traveling along the curve! */}
                  {shouldAnimateFlow && (
                    <circle r={isSpotlightEdge ? 4.2 : 3.2} fill="#fca5a5" filter="url(#glow-red)">
                      <animateMotion
                        dur={particleDur}
                        begin={particleDelay}
                        repeatCount="indefinite"
                        path={e.pathD}
                      />
                    </circle>
                  )}

                  {/* Gentle green commerce pulse on safe hub spotlight */}
                  {!reducedMotion && inFocus && isSafeHubEdge && selectedCaseId?.startsWith('SHIELD-') && (
                    <circle r={3.2} fill="#86efac" filter="url(#glow-green)">
                      <animateMotion
                        dur="3.2s"
                        begin={particleDelay}
                        repeatCount="indefinite"
                        path={e.pathD}
                      />
                    </circle>
                  )}

                  {/* Crisp 'X' Freeze Cut badge when intercepted */}
                  {e.isBlocked && inFocus && !showPill && (
                    <g transform={`translate(${mid.x.toFixed(1)}, ${mid.y.toFixed(1)})`}>
                      <circle r={8} fill="#082f49" stroke="#38bdf8" strokeWidth={1.6} />
                      <text textAnchor="middle" y={3.5} fill="#bae6fd" fontSize={10} fontWeight={700}>
                        ✕
                      </text>
                    </g>
                  )}

                  {/* Clean collision-free amount + dwell time pill on spotlight ring */}
                  {showPill && pill && (
                    <g transform={`translate(${pill.x.toFixed(1)}, ${pill.y.toFixed(1)})`}>
                      <rect
                        x={-35}
                        y={-11}
                        width={70}
                        height={22}
                        rx={11}
                        fill="#050b18"
                        stroke={e.isBlocked ? '#38bdf8' : '#ef4444'}
                        strokeWidth={1.3}
                      />
                      <text
                        textAnchor="middle"
                        y={3.8}
                        fill={e.isBlocked ? '#7dd3fc' : '#fecaca'}
                        fontSize={10}
                        fontWeight={600}
                        fontFamily="Fira Code, monospace"
                      >
                        {e.isBlocked
                          ? '✕ CUT'
                          : `${formatINRCompact(e.totalAmount)}${e.minDwell !== null && e.minDwell < 60 ? ` · ${Math.round(e.minDwell)}m` : ''}`}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* Account Nodes */}
          <g>
            {visibleAccounts.map((acc) => {
              const sc = analysis.scores.get(acc.id);
              const p = getPos(acc);
              const isSelected = selectedAccountId === acc.id;
              const isHovered = hoveredId === acc.id;
              const isFrozen = frozenNodeId === acc.id;
              const lockedOut = Boolean(sc?.isHiddenInSilo);
              const hero = acc.isGroundTruthMule || acc.isBenignHub || acc.role === 'victim' || isFrozen;
              const r = hero ? 17 : 9.5;

              const inFocus =
                !focusIds ||
                focusIds.has(acc.id) ||
                isSelected ||
                isHovered ||
                (selectedCaseId?.startsWith('SHIELD-') && visibleIdSet.has(acc.id));

              const col = colorsFor(acc, sc?.riskTier, isFrozen);
              const side = labelSideMap.get(acc.id) ?? 'bottom';
              const labelY = side === 'bottom' ? r + 15 : -(r + 13);
              const showLabel = hero || isSelected || isHovered;
              const shortLabel = acc.label.length > 15 ? `${acc.label.slice(0, 14)}…` : acc.label;
              const pillW = Math.max(66, shortLabel.length * 6.8 + 14);

              return (
                <g
                  key={acc.id}
                  transform={`translate(${p.x}, ${p.y})`}
                  opacity={lockedOut ? 0.22 : inFocus ? 1 : 0.2}
                  className="cursor-pointer"
                  style={{ transition: draggingNodeId === acc.id ? 'none' : 'opacity 200ms ease' }}
                  onPointerDown={(ev) => {
                    ev.stopPropagation();
                    setDraggingNodeId(acc.id);
                  }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onSelectAccount(acc.id);
                  }}
                  onMouseEnter={() => setHoveredId(acc.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === acc.id ? null : prev))}
                >
                  {/* Living pulse ring on active critical mules & frozen cut node */}
                  {inFocus && !lockedOut && (sc?.riskTier === 'critical' || isFrozen) && !reducedMotion && (
                    <circle
                      r={r + 4}
                      fill="none"
                      stroke={isFrozen ? '#38bdf8' : '#ef4444'}
                      strokeWidth={1.8}
                      className="pulse-ring"
                    />
                  )}

                  {/* Crisp Selection Halo */}
                  {(isSelected || isFrozen) && !lockedOut && (
                    <circle
                      r={r + 7}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth={2.2}
                      strokeDasharray={isFrozen ? '5 4' : undefined}
                    />
                  )}

                  {/* Shape-coded Accessible Node with Subtle Neon Glow */}
                  {acc.role === 'individual' ? (
                    <circle
                      r={isSelected || isHovered ? r + 2 : r}
                      fill={col.fill}
                      stroke={isSelected ? '#38bdf8' : col.stroke}
                      strokeWidth={hero ? 2.5 : 1.5}
                      filter={inFocus && hero ? col.glow : undefined}
                    />
                  ) : (
                    <path
                      d={shapePathForRole(acc.role, isSelected || isHovered ? r + 2 : r)}
                      fill={col.fill}
                      stroke={isSelected ? '#38bdf8' : col.stroke}
                      strokeWidth={2.5}
                      filter={inFocus && hero ? col.glow : undefined}
                    />
                  )}

                  {/* Big Readable Score inside Hero Nodes */}
                  {hero && !lockedOut && (
                    <text
                      textAnchor="middle"
                      y={acc.role === 'victim' ? 5 : 4.5}
                      fill={col.text}
                      fontSize={isFrozen ? 9.5 : 11}
                      fontWeight={700}
                      fontFamily="Fira Code, monospace"
                      pointerEvents="none"
                    >
                      {isFrozen ? 'CUT' : acc.role === 'victim' ? 'VIC' : sc?.score ?? ''}
                    </text>
                  )}

                  {/* Collision-Avoided Crisp Pill Label */}
                  {showLabel && !lockedOut && (
                    <g transform={`translate(0, ${labelY})`} pointerEvents="none">
                      <rect
                        x={-pillW / 2}
                        y={-10}
                        width={pillW}
                        height={19}
                        rx={5}
                        fill="rgba(2, 6, 23, 0.92)"
                        stroke={isSelected ? '#38bdf8' : acc.isBenignHub ? 'rgba(34,197,94,0.48)' : 'rgba(71,85,105,0.7)'}
                        strokeWidth={1}
                      />
                      <text
                        textAnchor="middle"
                        y={3.5}
                        fill={acc.isBenignHub ? '#86efac' : sc?.flaggedByGraph ? '#fecaca' : '#f1f5f9'}
                        fontSize={10.5}
                        fontWeight={600}
                        fontFamily="Fira Sans, sans-serif"
                      >
                        {shortLabel}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>

        {/* Clean Non-Overlapping Hover Card */}
        {hoveredAcc && hoveredScore && !draggingNodeId && (
          <div className="pointer-events-none absolute right-3 top-3 z-20 w-56 rounded-xl border border-slate-700 bg-[#071021]/95 p-3 shadow-2xl backdrop-blur-md">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">{hoveredAcc.label}</div>
                <div className="font-mono text-[10px] text-slate-400">
                  {hoveredAcc.bankId} · {hoveredAcc.role.toUpperCase()}
                </div>
              </div>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                  hoveredScore.flaggedByGraph
                    ? 'bg-red-500/20 text-red-300'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {hoveredScore.score}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-slate-800 pt-2 text-[11px]">
              <span className="text-slate-400">In: <strong className="font-mono text-slate-100">{formatINRCompact(hoveredScore.features.totalInflow)}</strong></span>
              <span className="text-slate-400">Hold: <strong className="font-mono text-slate-100">{formatDwell(hoveredScore.features.medianDwellMinutes)}</strong></span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
