import assert from 'node:assert/strict';
import { BANK_BOXES, generateDataset, injectScenario } from '../src/engine/generator';
import { analyzeDataset, simulateFreeze } from '../src/engine/scorer';
import { TRAIN_SEEDS, computeHeuristicAuc, evaluateMLOnDataset, getTrainedMLModel } from '../src/engine/mlModel';
import { runScaleBenchmark } from '../src/engine/benchmark';

const TEST_SEEDS = [42, 108, 256, 777, 999];

console.log('Running MuleLens Engineering Test Suite...\n');

// 1. Disjoint Train / Test Seeds
for (const s of TEST_SEEDS) {
  assert.ok(!(TRAIN_SEEDS as readonly number[]).includes(s), `Train/test seed leakage detected on seed ${s}`);
}
console.log('PASS [1/6] Zero train/test seed leakage (train 1..8, test 42/108/256/777/999)');

// 2. Bank boxes & node geometry strictly non-overlapping
const boxes = Object.entries(BANK_BOXES);
for (let i = 0; i < boxes.length; i++) {
  for (let j = i + 1; j < boxes.length; j++) {
    const [k1, a] = boxes[i];
    const [k2, b] = boxes[j];
    const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    assert.equal(overlap, false, `Bank boxes overlap: ${k1} vs ${k2}`);
  }
}
for (const seed of TEST_SEEDS) {
  const ds = generateDataset(seed);
  for (const a of ds.accounts) {
    const b = BANK_BOXES[a.bankId];
    assert.ok(a.x >= b.x + 16 && a.x <= b.x + b.w - 16, `Node ${a.id} X outside ${a.bankId}`);
    assert.ok(a.y >= b.y + 54 && a.y <= b.y + b.h - 16, `Node ${a.id} Y in header or outside ${a.bankId}`);
  }
  for (let i = 0; i < ds.accounts.length; i++) {
    for (let j = i + 1; j < ds.accounts.length; j++) {
      const d = Math.hypot(ds.accounts[i].x - ds.accounts[j].x, ds.accounts[i].y - ds.accounts[j].y);
      assert.ok(d >= 34, `Node overlap on seed ${seed}: ${ds.accounts[i].id} & ${ds.accounts[j].id} (${d.toFixed(1)}px)`);
    }
  }
}
console.log('PASS [2/6] Zero bank-box, header-strip, or node overlaps across 5 seeds');

// 3. Heuristic Engine vs Naive Rules & Siloed Blindspot
for (const seed of TEST_SEEDS) {
  const ds = generateDataset(seed);
  const cons = analyzeDataset(ds, 'consortium', 'APEX', 52);
  const silo = analyzeDataset(ds, 'siloed', 'APEX', 52);
  assert.ok(cons.graphMetrics.recall >= 0.9, `Consortium recall too low on seed ${seed}: ${cons.graphMetrics.recall}`);
  assert.ok(cons.graphMetrics.merchantFpr === 0, `Expected 0% merchant FPR on clean seed ${seed}`);
  assert.ok(cons.naiveMetrics.merchantFpr > 0.5, `Baseline should expose merchant FPR problem`);
  assert.ok(silo.graphMetrics.recall < cons.graphMetrics.recall, `Silo recall must trail Consortium recall`);
}
console.log('PASS [3/6] Heuristic engine beats Naive rules & proves Silo blindspot on all 5 seeds');

// 4. Trained In-Browser ML Classifier (Out-of-sample ROC-AUC!)
const model = getTrainedMLModel();
assert.ok(model.trainingSamples > 250, 'ML training set unexpectedly small');
const ds42 = generateDataset(42);
const cons42 = analyzeDataset(ds42, 'consortium', 'APEX', 52);
const ml42 = evaluateMLOnDataset(ds42, cons42.visibleTransactions, 52);
const heurAuc = computeHeuristicAuc(ds42, cons42.scores);
assert.ok(ml42.rocAuc >= 0.9, `Trained ML ROC-AUC below 0.90: ${ml42.rocAuc}`);
assert.ok(heurAuc.rocAuc >= 0.9, `Heuristic ROC-AUC below 0.90: ${heurAuc.rocAuc}`);
console.log(
  `PASS [4/6] Trained ML out-of-sample ROC-AUC: ${(ml42.rocAuc * 100).toFixed(1)}% (PR-AUC ${(ml42.prAuc * 100).toFixed(1)}%) | Heuristic ROC-AUC: ${(heurAuc.rocAuc * 100).toFixed(1)}% | Trained in ${model.trainingTimeMs.toFixed(1)}ms`
);

// 5. Freeze Cut Simulation + Stealth Evader + Benign Spike Invariants
const cut = simulateFreeze('ML-A1', ds42.accounts, cons42.visibleTransactions, cons42.scores);
assert.ok(cut.blockedIllicitAmount > 400000, 'Optimal freeze cut should intercept > ₹4L');
assert.equal(cut.collateralInnocentAmount, 0, 'Freezing ML-A1 should have ₹0 innocent collateral');
const stealth = injectScenario(ds42, 'stealth_evader');
const stealthRes = analyzeDataset(stealth.dataset, 'consortium', 'APEX', 52);
const stealthCaught = stealth.dataset.accounts
  .filter((a) => a.caseId === stealth.caseId)
  .some((a) => stealthRes.scores.get(a.id)?.flaggedByGraph);
assert.ok(stealthCaught, 'Stealth evader ring should have at least 1 flagged node');
const fest = injectScenario(ds42, 'benign_merchant_spike');
const festRes = analyzeDataset(fest.dataset, 'consortium', 'APEX', 52);
const festNode = fest.dataset.accounts.find((a) => a.caseId === fest.caseId)!;
assert.equal(festRes.scores.get(festNode.id)?.flaggedByGraph, false, 'Festival shop spike must stay SAFE');
console.log('PASS [5/6] Freeze cut, stealth evader detection, and festival merchant shield verified');

// 6. 10,000-Transaction Scale Benchmark
const bench = runScaleBenchmark(1000, 10000, 2026);
assert.ok(bench.scoringMs < 500, `10K scoring exceeded 500ms budget: ${bench.scoringMs.toFixed(1)}ms`);
assert.ok(bench.ringsDetected >= 10, `Scale benchmark missed rings: ${bench.ringsDetected}/${bench.plantedRings}`);
console.log(
  `PASS [6/6] 10K-txn scale benchmark: ${bench.scoringMs.toFixed(1)}ms (${bench.txnsPerSecond.toLocaleString()} txns/s), ${bench.ringsDetected}/${bench.plantedRings} rings caught`
);

console.log('\nALL 6 TEST SUITES PASSED!');
