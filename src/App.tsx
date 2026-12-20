import { useCallback, useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { generateDataset, injectScenario } from './engine/generator';
import type { InjectableScenario } from './engine/generator';
import { analyzeDataset, simulateFreeze } from './engine/scorer';
import type { BankId, Dataset, VisibilityMode } from './engine/types';
import { TopCommandBar } from './components/TopCommandBar';
import type { ActiveTab } from './components/TopCommandBar';
import { LeftRail } from './components/LeftRail';
import { GraphCanvas } from './components/GraphCanvas';
import { InspectorPanel } from './components/InspectorPanel';
import { EvaluationLab } from './components/EvaluationLab';
import { ScaleApiLab } from './components/ScaleApiLab';
import type { AppealRecord } from './components/ScaleApiLab';
import { LedgerView } from './components/LedgerView';
import { TimelineReplayBar } from './components/TimelineReplayBar';
import { DemoTourBanner, TOUR_STEPS } from './components/DemoTourBanner';

export function App() {
  const [dataset, setDataset] = useState<Dataset>(() => generateDataset(42));
  const [activeTab, setActiveTab] = useState<ActiveTab>('graph');
  const [visibilityMode, setVisibilityMode] = useState<VisibilityMode>('consortium');
  const [siloBankId, setSiloBankId] = useState<BankId>('APEX');
  const [threshold, setThreshold] = useState<number>(52);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>('RING-ALPHA');
  const [showBackgroundUsers, setShowBackgroundUsers] = useState<boolean>(false);
  const [frozenNodeId, setFrozenNodeId] = useState<string | null>(null);
  const [nodePositions, setNodePositions] = useState<Record<string, { x: number; y: number }>>({});
  const [replayTimeMin, setReplayTimeMin] = useState<number>(2880);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(3);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [realisticNoise, setRealisticNoise] = useState<boolean>(false);
  const [appeals, setAppeals] = useState<AppealRecord[]>([]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const analysis = useMemo(
    () => analyzeDataset(dataset, visibilityMode, siloBankId, threshold),
    [dataset, visibilityMode, siloBankId, threshold]
  );

  const freezeSim = useMemo(() => {
    if (!frozenNodeId) return null;
    return simulateFreeze(
      frozenNodeId,
      dataset.accounts,
      analysis.visibleTransactions,
      analysis.scores
    );
  }, [frozenNodeId, dataset.accounts, analysis.visibleTransactions, analysis.scores]);

  // Animated timeline playback loop
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setReplayTimeMin((prev) => {
        const next = prev + 8 * speed;
        if (next >= dataset.tMax) {
          setIsPlaying(false);
          return dataset.tMax;
        }
        return next;
      });
    }, 90);
    return () => window.clearInterval(id);
  }, [isPlaying, speed, dataset.tMax]);

  // Keyboard Escape shortcut to clear focus / close tour
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (tourStep !== null) setTourStep(null);
        else if (selectedAccountId) setSelectedAccountId(null);
        else if (selectedCaseId) setSelectedCaseId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tourStep, selectedAccountId, selectedCaseId]);

  // Apply Guided 4-Step Judge Keynote Tour state choreography
  const applyTourStep = useCallback(
    (step: number) => {
      setActiveTab('graph');
      setReplayTimeMin(dataset.tMax);
      setIsPlaying(false);
      if (step === 0) {
        setVisibilityMode('siloed');
        setSiloBankId('APEX');
        setSelectedCaseId('RING-ALPHA');
        setSelectedAccountId(null);
        setFrozenNodeId(null);
      } else if (step === 1) {
        setVisibilityMode('consortium');
        setSelectedCaseId('RING-ALPHA');
        setSelectedAccountId('ML-A1');
        setFrozenNodeId(null);
      } else if (step === 2) {
        setVisibilityMode('consortium');
        setSelectedCaseId('RING-ALPHA');
        const cutNode = analysis.optimalFreezeNodeId ?? 'ML-A1';
        setFrozenNodeId(cutNode);
        setSelectedAccountId(cutNode);
      } else if (step === 3) {
        setVisibilityMode('consortium');
        setFrozenNodeId(null);
        setSelectedCaseId('SHIELD-MERCHANT');
        setSelectedAccountId('HUB-SURYA');
      }
    },
    [dataset.tMax, analysis.optimalFreezeNodeId]
  );

  const handleStartTour = () => {
    if (tourStep !== null) {
      setTourStep(null);
      return;
    }
    setTourStep(0);
    applyTourStep(0);
  };

  const handleTourChange = (next: number) => {
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, next));
    setTourStep(clamped);
    applyTourStep(clamped);
  };

  const handleSeedChange = (seed: number, noiseOverride?: boolean) => {
    const useNoise = noiseOverride ?? realisticNoise;
    const fresh = generateDataset(seed, useNoise);
    setDataset(fresh);
    setNodePositions({});
    setSelectedAccountId(null);
    setSelectedCaseId('RING-ALPHA');
    setFrozenNodeId(null);
    setReplayTimeMin(fresh.tMax);
    setIsPlaying(false);
    showToast(`Loaded dataset #${seed} (${useNoise ? 'realistic noise' : 'clean'})`);
  };

  const handleToggleNoise = () => {
    const next = !realisticNoise;
    setRealisticNoise(next);
    handleSeedChange(dataset.seed, next);
  };

  const handleSubmitAppeal = (accountId: string, tokenHash: string, reason: string) => {
    const rec: AppealRecord = {
      id: `DSP-${Date.now().toString().slice(-5)}`,
      accountId,
      tokenHash,
      reason,
      status: 'SAFE_LISTED',
      createdAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' IST',
    };
    setAppeals((prev) => [rec, ...prev]);
    showToast(`Dispute logged for ${tokenHash} — safe-list review queued`);
  };

  const handleInject = (kind: InjectableScenario) => {
    const { dataset: updated, caseId } = injectScenario(dataset, kind);
    setDataset(updated);
    setActiveTab('graph');
    setVisibilityMode('consortium');
    setSelectedCaseId(caseId);
    setReplayTimeMin(updated.tMax);
    setIsPlaying(false);
    const labelMap: Record<InjectableScenario, string> = {
      layering_ring: 'Injected 4-bank layering ring — graph rescored live',
      wash_loop: 'Injected 3-bank circular wash loop — cycle detector triggered',
      structuring: 'Injected sub-₹1L smurfing cluster — structuring flagged',
      stealth_evader: 'Injected daytime Stealth Evader — uneven splits & delayed hops!',
      benign_merchant_spike: 'Injected benign Festival Shop spike — check Safe Shops!',
    };
    showToast(labelMap[kind]);
  };

  const handleMoveNode = (accountId: string, x: number, y: number) => {
    setNodePositions((prev) => ({ ...prev, [accountId]: { x, y } }));
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (replayTimeMin >= dataset.tMax - 10) {
      setReplayTimeMin(1380); // Jump right near the golden-hour scam bursts!
    }
    setIsPlaying(true);
  };

  const activeTxnsInWindow = useMemo(
    () => analysis.visibleTransactions.filter((t) => t.timestampMin <= replayTimeMin),
    [analysis.visibleTransactions, replayTimeMin]
  );

  const illicitTracedSoFar = useMemo(
    () => activeTxnsInWindow.filter((t) => t.isIllicit).reduce((s, t) => s + t.amount, 0),
    [activeTxnsInWindow]
  );

  const flaggedAccountCount = useMemo(() => {
    let c = 0;
    for (const s of analysis.scores.values()) if (s.flaggedByGraph) c++;
    return c;
  }, [analysis.scores]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#020617] text-[#F8FAFC]">
      <TopCommandBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        visibilityMode={visibilityMode}
        onVisibilityChange={(m) => {
          setVisibilityMode(m);
          showToast(
            m === 'consortium'
              ? 'Cross-Bank Consortium active (salted token hashes)'
              : `Single-Bank Silo active (${siloBankId} ledger only)`
          );
        }}
        siloBankId={siloBankId}
        onSiloBankChange={setSiloBankId}
        banks={dataset.banks}
        siloRecallGap={analysis.siloRecallGap}
        flaggedCount={flaggedAccountCount}
        onStartTour={handleStartTour}
        tourActive={tourStep !== null}
      />

      {/* Main Responsive Workspace */}
      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {activeTab === 'graph' && (
          <>
            <div className="hidden h-full lg:block">
              <LeftRail
                dataset={dataset}
                analysis={analysis}
                threshold={threshold}
                onThresholdChange={setThreshold}
                selectedCaseId={selectedCaseId}
                onSelectCase={(cid) => {
                  setSelectedCaseId(cid);
                  if (cid && cid !== '__ALL_RINGS__') {
                    const first = dataset.accounts.find((a) => a.caseId === cid);
                    if (first) setSelectedAccountId(first.id);
                  } else {
                    setSelectedAccountId(null);
                  }
                }}
                onInject={handleInject}
                onSeedChange={handleSeedChange}
                onApplyOptimalFreeze={() => {
                  if (analysis.optimalFreezeNodeId) {
                    setFrozenNodeId(analysis.optimalFreezeNodeId);
                    setSelectedAccountId(analysis.optimalFreezeNodeId);
                    showToast(`Simulated min-cut freeze on ${analysis.optimalFreezeNodeId}`);
                  }
                }}
                frozenNodeId={frozenNodeId}
                onClearFreeze={() => setFrozenNodeId(null)}
              />
            </div>

            <div className="relative min-h-0 flex-1">
              {tourStep !== null && (
                <DemoTourBanner
                  stepIndex={tourStep}
                  onPrev={() => handleTourChange(tourStep - 1)}
                  onNext={() => handleTourChange(tourStep + 1)}
                  onClose={() => setTourStep(null)}
                />
              )}

              <GraphCanvas
                dataset={dataset}
                analysis={analysis}
                selectedAccountId={selectedAccountId}
                onSelectAccount={setSelectedAccountId}
                selectedCaseId={selectedCaseId}
                showBackgroundUsers={showBackgroundUsers}
                onToggleBackgroundUsers={() => setShowBackgroundUsers((v) => !v)}
                replayTimeMin={replayTimeMin}
                isReplaying={isPlaying}
                frozenNodeId={frozenNodeId}
                freezeSim={freezeSim}
                nodePositions={nodePositions}
                onMoveNode={handleMoveNode}
                tourActive={tourStep !== null}
              />

              <TimelineReplayBar
                tMin={dataset.tMin}
                tMax={dataset.tMax}
                replayTimeMin={replayTimeMin}
                onSeek={(v) => {
                  setIsPlaying(false);
                  setReplayTimeMin(v);
                }}
                isPlaying={isPlaying}
                onTogglePlay={handleTogglePlay}
                onResetFull={() => {
                  setIsPlaying(false);
                  setReplayTimeMin(dataset.tMax);
                }}
                speed={speed}
                onSpeedChange={setSpeed}
                startEpochMs={dataset.startEpochMs}
                activeTxnCount={activeTxnsInWindow.length}
                totalTxnCount={analysis.visibleTransactions.length}
                illicitTracedSoFar={illicitTracedSoFar}
              />
            </div>

            <div className="hidden h-full lg:block">
              <InspectorPanel
                dataset={dataset}
                analysis={analysis}
                selectedAccountId={selectedAccountId}
                onSelectAccount={setSelectedAccountId}
                frozenNodeId={frozenNodeId}
                onToggleFreeze={(nodeId) =>
                  setFrozenNodeId((prev) => (prev === nodeId ? null : nodeId))
                }
              />
            </div>

            {/* Mobile / Tablet Controls Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open story controls"
              className="fixed bottom-20 left-3 z-30 flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-700 bg-[#0b1120]/95 px-3 py-2 text-xs font-medium text-slate-100 shadow-xl backdrop-blur-md lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
              Stories
            </button>

            {mobileMenuOpen && (
              <div className="fixed inset-0 z-50 flex lg:hidden">
                <div className="h-full w-[280px] max-w-[85vw] overflow-y-auto border-r border-slate-700 bg-[#070d1a] shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2">
                    <span className="text-xs font-semibold text-white">Stories & Controls</span>
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen(false)}
                      aria-label="Close controls"
                      className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <LeftRail
                    dataset={dataset}
                    analysis={analysis}
                    threshold={threshold}
                    onThresholdChange={setThreshold}
                    selectedCaseId={selectedCaseId}
                    onSelectCase={(cid) => {
                      setSelectedCaseId(cid);
                      setMobileMenuOpen(false);
                      if (cid && cid !== '__ALL_RINGS__') {
                        const first = dataset.accounts.find((a) => a.caseId === cid);
                        if (first) setSelectedAccountId(first.id);
                      }
                    }}
                    onInject={(k) => {
                      handleInject(k);
                      setMobileMenuOpen(false);
                    }}
                    onSeedChange={(s) => {
                      handleSeedChange(s);
                      setMobileMenuOpen(false);
                    }}
                    onApplyOptimalFreeze={() => {
                      if (analysis.optimalFreezeNodeId) {
                        setFrozenNodeId(analysis.optimalFreezeNodeId);
                        setSelectedAccountId(analysis.optimalFreezeNodeId);
                        showToast(`Simulated min-cut freeze on ${analysis.optimalFreezeNodeId}`);
                      }
                      setMobileMenuOpen(false);
                    }}
                    frozenNodeId={frozenNodeId}
                    onClearFreeze={() => setFrozenNodeId(null)}
                  />
                </div>
                <button
                  type="button"
                  aria-label="Dismiss controls backdrop"
                  className="flex-1 bg-black/55 backdrop-blur-[1px]"
                  onClick={() => setMobileMenuOpen(false)}
                />
              </div>
            )}

            {/* Mobile Inspector Drawer when a node is tapped */}
            {selectedAccountId && (
              <div className="fixed inset-x-0 bottom-0 z-40 max-h-[62vh] overflow-hidden rounded-t-2xl border-t border-slate-700 bg-[#070d1a] shadow-2xl lg:hidden">
                <InspectorPanel
                  dataset={dataset}
                  analysis={analysis}
                  selectedAccountId={selectedAccountId}
                  onSelectAccount={setSelectedAccountId}
                  frozenNodeId={frozenNodeId}
                  onToggleFreeze={(nodeId) =>
                    setFrozenNodeId((prev) => (prev === nodeId ? null : nodeId))
                  }
                  onCloseMobile={() => setSelectedAccountId(null)}
                />
              </div>
            )}
          </>
        )}

        {activeTab === 'eval' && (
          <div className="min-h-0 flex-1 overflow-hidden">
            <EvaluationLab
              dataset={dataset}
              analysis={analysis}
              threshold={threshold}
              onThresholdChange={setThreshold}
              realisticNoise={realisticNoise}
              onToggleNoise={handleToggleNoise}
            />
          </div>
        )}

        {activeTab === 'scale' && (
          <div className="min-h-0 flex-1 overflow-hidden">
            <ScaleApiLab
              dataset={dataset}
              analysis={analysis}
              appeals={appeals}
              onSubmitAppeal={handleSubmitAppeal}
            />
          </div>
        )}

        {activeTab === 'ledger' && (
          <div className="min-h-0 flex-1 overflow-hidden">
            <LedgerView
              dataset={dataset}
              analysis={analysis}
              onSelectAccountAndOpenGraph={(id) => {
                setSelectedAccountId(id);
                setSelectedCaseId(null);
                setActiveTab('graph');
              }}
            />
          </div>
        )}

        {/* Toast Feedback */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-20 right-4 z-50 rounded-lg border border-sky-400/40 bg-[#071526]/95 px-3 py-2 text-xs font-medium text-sky-100 shadow-2xl backdrop-blur-md"
          >
            {toast}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
