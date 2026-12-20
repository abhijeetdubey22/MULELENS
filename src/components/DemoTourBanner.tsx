import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';

export interface TourStep {
  title: string;
  body: string;
  badge: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    badge: 'STEP 1 OF 4 · THE PROBLEM',
    title: 'One Bank Alone Cannot See the Scam',
    body: 'You are seeing only Apex Bank. Because stolen money jumps across 5 banks in 14 minutes, each bank sees a dead end and misses most of the ring.',
  },
  {
    badge: 'STEP 2 OF 4 · OUR SOLUTION',
    title: 'All 5 Banks Connect — Pseudonymised Tokens',
    body: 'Banks share only pseudonymised token hashes (no customer names or raw balances). Suddenly the entire 5-bank scam trail lights up red from Victim to ATM Exit.',
  },
  {
    badge: 'STEP 3 OF 4 · SMART ACTION',
    title: 'Freeze Just 1 Account to Stop the Ring',
    body: 'MuleLens picks the single best cut account (ML-A1). Freezing it blocks ₹4.65L+ of stolen flow before cash-out with ₹0 harm to innocent customers.',
  },
  {
    badge: 'STEP 4 OF 4 · NO FALSE FREEZES',
    title: 'Real Busy Shops Stay Green & Open',
    body: 'Basic bank rules wrongly freeze Surya Kirana just because it handles lots of money. MuleLens checks repeat customers and business hours so it stays SAFE.',
  },
];

interface DemoTourBannerProps {
  stepIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function DemoTourBanner({ stepIndex, onPrev, onNext, onClose }: DemoTourBannerProps) {
  const step = TOUR_STEPS[stepIndex];
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div className="absolute left-1/2 top-3 z-30 w-[calc(100%-24px)] max-w-xl -translate-x-1/2 rounded-xl border border-sky-400/50 bg-[#071526]/95 p-3 shadow-[0_12px_40px_rgba(0,0,0,0.7)] backdrop-blur-md">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-sky-300">
            <Sparkles className="h-3 w-3 text-emerald-400" />
            {step.badge}
          </div>
          <h3 className="text-xs font-semibold text-slate-50 sm:text-sm">{step.title}</h3>
          <p className="text-[11px] leading-relaxed text-slate-300">{step.body}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close judge tour"
          className="cursor-pointer rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-2.5 flex items-center justify-between border-t border-slate-700/70 pt-2">
        <div className="flex items-center gap-1">
          {TOUR_STEPS.map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex ? 'w-5 bg-sky-400' : 'w-1.5 bg-slate-600'
              }`}
            />
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={onPrev}
            className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeft className="h-3 w-3" /> Back
          </button>
          <button
            type="button"
            onClick={isLast ? onClose : onNext}
            className="flex cursor-pointer items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 transition hover:bg-sky-400"
          >
            {isLast ? 'Finish Tour' : 'Next'} {!isLast && <ArrowRight className="h-3 w-3" />}
          </button>
        </div>
      </div>
    </div>
  );
}
