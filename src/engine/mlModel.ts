import type { AccountFeatures, Account, Dataset, Transaction } from './types';
import { generateDataset } from './generator';
import { extractGraphFeatures } from './features';

/**
 * Real in-browser L2-regularized Logistic Regression classifier trained strictly
 * on disjoint synthetic training seeds (1..8) — ZERO overlap with evaluation
 * seeds (42, 108, 256, 777, 999) to guarantee honest out-of-sample metrics.
 */
export const TRAIN_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export const ML_FEATURE_NAMES = [
  'rapidDwellSignal',
  'passThroughRatio',
  'crossBankReach',
  'cycleParticipation',
  'structuringRatio',
  'burstSpikeLog',
  'youngAccountSignal',
  'cashoutProximity',
  'offHoursRatio',
  'repeatCustomerLoyalty',
] as const;

export const ML_FEATURE_LABELS: Record<(typeof ML_FEATURE_NAMES)[number], string> = {
  rapidDwellSignal: 'Fast Fund Exit (Low Dwell)',
  passThroughRatio: 'In = Out Pass-Through',
  crossBankReach: 'Multi-Bank Reach (2-hop)',
  cycleParticipation: 'Circular Loop Count',
  structuringRatio: 'Sub-₹1L Split Ratio',
  burstSpikeLog: 'Dormant Wakeup Spike',
  youngAccountSignal: 'New Account Age Risk',
  cashoutProximity: 'ATM / Exit Sink Link',
  offHoursRatio: 'Night-Time Transfer Ratio',
  repeatCustomerLoyalty: 'Repeat Customers (Shield)',
};

export interface TrainedMLModel {
  featureNames: readonly string[];
  weights: number[];
  bias: number;
  means: number[];
  stds: number[];
  trainingSamples: number;
  trainingPositives: number;
  trainingTimeMs: number;
  trainSeeds: readonly number[];
  epochs: number;
  finalLoss: number;
}

export interface MLAccountPrediction {
  accountId: string;
  probability: number; // 0..1
  score: number; // 0..100
  flagged: boolean;
}

export interface MLEvalSummary {
  precision: number;
  recall: number;
  f1: number;
  fpr: number;
  merchantFpr: number;
  merchantFp: number;
  merchantTotal: number;
  rocAuc: number;
  prAuc: number;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  innocentFrozenAmount: number;
  illicitCaughtAmount: number;
  predictions: Map<string, MLAccountPrediction>;
}

function sigmoid(z: number): number {
  const clamped = Math.max(-35, Math.min(35, z));
  return 1 / (1 + Math.exp(-clamped));
}

export function featurizeForML(acc: Account, f: AccountFeatures): number[] {
  const rapidDwellSignal =
    f.medianDwellMinutes === null
      ? 0
      : Math.max(0, 1 - Math.min(f.medianDwellMinutes, 90) / 90);
  const crossBankReachNorm = Math.min(f.crossBankReach, 5) / 5;
  const cycleNorm = Math.min(f.cycleCount, 3) / 3;
  const burstLog = Math.min(1, Math.log10(Math.max(1, f.burstSpikeRatio)) / 2.6);
  const youngAge = Math.max(0, 1 - Math.min(acc.accountAgeDays, 365) / 365);
  const cashout = f.hasCashoutLink ? 1 : 0;

  return [
    rapidDwellSignal,
    f.passThroughRatio,
    crossBankReachNorm,
    cycleNorm,
    f.structuringRatio,
    burstLog,
    youngAge,
    cashout,
    f.offHoursRatio,
    f.repeatCounterpartyRatio,
  ];
}

function computeAucFromPairs(pairs: { score: number; label: number }[]): {
  rocAuc: number;
  prAuc: number;
} {
  const sorted = [...pairs].sort((a, b) => b.score - a.score);
  const totalPos = sorted.filter((p) => p.label === 1).length;
  const totalNeg = sorted.length - totalPos;
  if (totalPos === 0 || totalNeg === 0) return { rocAuc: 0.5, prAuc: 0.5 };

  let tp = 0;
  let fp = 0;
  let prevFpr = 0;
  let prevTpr = 0;
  let rocAuc = 0;

  let prevRec = 0;
  let prevPrec = 1;
  let prAuc = 0;

  for (const p of sorted) {
    if (p.label === 1) tp++;
    else fp++;
    const tpr = tp / totalPos;
    const fpr = fp / totalNeg;
    const prec = tp / (tp + fp);

    // Trapezoidal ROC integration
    rocAuc += (fpr - prevFpr) * ((tpr + prevTpr) / 2);
    prevFpr = fpr;
    prevTpr = tpr;

    // Stepwise PR integration
    prAuc += (tpr - prevRec) * ((prec + prevPrec) / 2);
    prevRec = tpr;
    prevPrec = prec;
  }

  return {
    rocAuc: Math.max(0, Math.min(1, rocAuc)),
    prAuc: Math.max(0, Math.min(1, prAuc)),
  };
}

let cachedModel: TrainedMLModel | null = null;

/**
 * Trains the logistic regression model once on seeds 1..8 and caches it.
 * Execution takes ~5–15ms in the browser.
 */
export function getTrainedMLModel(): TrainedMLModel {
  if (cachedModel) return cachedModel;

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const X: number[][] = [];
  const y: number[] = [];

  for (const seed of TRAIN_SEEDS) {
    const ds = generateDataset(seed);
    const { features } = extractGraphFeatures(ds.accounts, ds.transactions);
    for (const acc of ds.accounts) {
      const f = features.get(acc.id)!;
      X.push(featurizeForML(acc, f));
      y.push(acc.isGroundTruthMule ? 1 : 0);
    }
  }

  const n = X.length;
  const d = ML_FEATURE_NAMES.length;
  const means = new Array<number>(d).fill(0);
  const stds = new Array<number>(d).fill(1);

  for (let j = 0; j < d; j++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += X[i][j];
    means[j] = sum / n;
    let v = 0;
    for (let i = 0; i < n; i++) v += (X[i][j] - means[j]) ** 2;
    stds[j] = Math.sqrt(v / n) || 1;
  }

  const Xstd = X.map((row) => row.map((val, j) => (val - means[j]) / stds[j]));
  const weights = new Array<number>(d).fill(0);
  let bias = -1.2;

  // Class weighting balances rare fraud mules (~25%) vs benign accounts (~75%)
  const posCount = y.reduce((s, v) => s + v, 0);
  const negCount = n - posCount;
  const posWeight = negCount / Math.max(posCount, 1);

  const lr = 0.22;
  const l2 = 0.04;
  const epochs = 180;
  let finalLoss = 0;

  for (let ep = 0; ep < epochs; ep++) {
    const gradW = new Array<number>(d).fill(0);
    let gradB = 0;
    let lossSum = 0;

    for (let i = 0; i < n; i++) {
      let z = bias;
      for (let j = 0; j < d; j++) z += weights[j] * Xstd[i][j];
      const pred = sigmoid(z);
      const wSample = y[i] === 1 ? Math.min(posWeight, 2.8) : 1;
      const err = (pred - y[i]) * wSample;
      gradB += err;
      for (let j = 0; j < d; j++) gradW[j] += err * Xstd[i][j];

      const pSafe = Math.max(1e-7, Math.min(1 - 1e-7, pred));
      lossSum += -wSample * (y[i] * Math.log(pSafe) + (1 - y[i]) * Math.log(1 - pSafe));
    }

    bias -= (lr * gradB) / n;
    for (let j = 0; j < d; j++) {
      weights[j] -= lr * (gradW[j] / n + l2 * weights[j]);
    }
    finalLoss = lossSum / n;
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  cachedModel = {
    featureNames: ML_FEATURE_NAMES,
    weights,
    bias,
    means,
    stds,
    trainingSamples: n,
    trainingPositives: posCount,
    trainingTimeMs: Math.max(0.2, t1 - t0),
    trainSeeds: TRAIN_SEEDS,
    epochs,
    finalLoss,
  };
  return cachedModel;
}

export function evaluateMLOnDataset(
  dataset: Dataset,
  visibleTransactions: Transaction[],
  thresholdPct = 52
): MLEvalSummary {
  const model = getTrainedMLModel();
  const { features } = extractGraphFeatures(dataset.accounts, visibleTransactions);
  const predictions = new Map<string, MLAccountPrediction>();
  const aucPairs: { score: number; label: number }[] = [];

  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let merchantFp = 0;
  let merchantTotal = 0;
  let innocentFrozenAmount = 0;
  let illicitCaughtAmount = 0;

  for (const acc of dataset.accounts) {
    const f = features.get(acc.id)!;
    const raw = featurizeForML(acc, f);
    let z = model.bias;
    for (let j = 0; j < raw.length; j++) {
      z += model.weights[j] * ((raw[j] - model.means[j]) / model.stds[j]);
    }
    const prob = sigmoid(z);
    const score = Math.round(prob * 100);
    const flagged = score >= thresholdPct;

    predictions.set(acc.id, { accountId: acc.id, probability: prob, score, flagged });
    aucPairs.push({ score: prob, label: acc.isGroundTruthMule ? 1 : 0 });

    const flow = Math.max(f.totalInflow, f.totalOutflow);
    if (acc.isBenignHub) {
      merchantTotal++;
      if (flagged) merchantFp++;
    }
    if (acc.isGroundTruthMule) {
      if (flagged) {
        tp++;
        illicitCaughtAmount += flow;
      } else {
        fn++;
      }
    } else {
      if (flagged) {
        fp++;
        innocentFrozenAmount += flow;
      } else {
        tn++;
      }
    }
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const fpr = fp + tn > 0 ? fp / (fp + tn) : 0;
  const merchantFpr = merchantTotal > 0 ? merchantFp / merchantTotal : 0;
  const { rocAuc, prAuc } = computeAucFromPairs(aucPairs);

  return {
    precision,
    recall,
    f1,
    fpr,
    merchantFpr,
    merchantFp,
    merchantTotal,
    rocAuc,
    prAuc,
    tp,
    fp,
    tn,
    fn,
    innocentFrozenAmount,
    illicitCaughtAmount,
    predictions,
  };
}

export function computeHeuristicAuc(
  dataset: Dataset,
  scores: Map<string, { score: number }>
): { rocAuc: number; prAuc: number } {
  const pairs = dataset.accounts.map((a) => ({
    score: (scores.get(a.id)?.score ?? 0) / 100,
    label: a.isGroundTruthMule ? 1 : 0,
  }));
  return computeAucFromPairs(pairs);
}
