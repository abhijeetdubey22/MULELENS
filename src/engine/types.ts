export type BankId = 'APEX' | 'SAHYADRI' | 'DECCAN' | 'MERIDIAN' | 'KONKAN';

export interface BankMeta {
  id: BankId;
  name: string;
  shortName: string;
  color: string;
  bgTint: string;
  borderTint: string;
  hubCenter: { x: number; y: number };
}

export type AccountRole = 'individual' | 'merchant' | 'payroll' | 'escrow' | 'cashout' | 'victim';

export type MuleTypology =
  | 'layering_ring'
  | 'wash_loop'
  | 'structuring'
  | 'dormant_wakeup'
  | 'benign_merchant_spike'
  | 'normal';

export interface Account {
  id: string;
  tokenHash: string; // Salted cross-bank privacy alias (zero PII)
  label: string; // Synthetic display name
  bankId: BankId;
  role: AccountRole;
  isGroundTruthMule: boolean;
  isBenignHub: boolean; // Merchant, payroll, or escrow hub used to measure Merchant FPR
  typology: MuleTypology;
  caseId: string | null; // Planted cluster ID (if part of a planted ring or benign hub showcase)
  accountAgeDays: number;
  historicalAvgDailyInflow: number; // Used for dormant-to-active spike detection
  x: number;
  y: number;
  injected?: boolean;
}

export interface Transaction {
  id: string;
  from: string;
  to: string;
  amount: number; // INR
  timestampMin: number; // Minutes since simulation T0 (0..2880 for 48 hours)
  channel: 'UPI' | 'IMPS' | 'NEFT' | 'RTGS' | 'ATM_EXIT';
  isIllicit: boolean;
  typology: MuleTypology;
  caseId: string | null;
  note?: string;
}

export interface CaseDefinition {
  id: string;
  title: string;
  subtitle: string;
  typology: MuleTypology;
  kind: 'mule_ring' | 'benign_shield';
  plantedAtMin: number;
  injected?: boolean;
}

export interface Dataset {
  seed: number;
  banks: BankMeta[];
  accounts: Account[];
  transactions: Transaction[];
  cases: CaseDefinition[];
  tMin: number;
  tMax: number;
  startEpochMs: number;
}

export type VisibilityMode = 'consortium' | 'siloed';

export interface ReasonFactor {
  code: string;
  label: string;
  detail: string;
  delta: number; // Positive = increases mule risk, negative = Merchant Shield credit
  kind: 'risk' | 'shield';
}

export interface AccountFeatures {
  txInCount: number;
  txOutCount: number;
  totalInflow: number;
  totalOutflow: number;
  passThroughRatio: number; // 0..1
  medianDwellMinutes: number | null; // Median time from incoming credit to next outgoing debit
  crossBankReach: number; // Unique banks touched within 2 hops (including own)
  directCrossBankTxns: number;
  cycleCount: number; // Simple directed cycles of length 2..5 passing through node
  structuringRatio: number; // Fraction of outgoing txns in ₹45k–₹99.5k band
  repeatCounterpartyRatio: number; // 0..1 fraction of txns from/to repeat counterparties
  uniqueInPartners: number;
  uniqueOutPartners: number;
  offHoursRatio: number; // Fraction of txns between 22:00 and 06:00 IST
  burstSpikeRatio: number; // Observed inflow relative to historical daily baseline
  fanOutVelocity: number; // Max distinct outgoing recipients within any 60-min window
  hasCashoutLink: boolean;
}

export interface AccountScore {
  accountId: string;
  score: number; // 0..100 (MuleLens Graph Engine)
  riskTier: 'critical' | 'elevated' | 'watch' | 'cleared';
  flaggedByGraph: boolean;
  flaggedByNaive: boolean;
  naiveReason: string;
  features: AccountFeatures;
  reasons: ReasonFactor[];
  clusterId: string | null;
  visibleTxCount: number;
  isHiddenInSilo: boolean;
}

export interface DetectedCluster {
  id: string;
  label: string;
  accountIds: string[];
  bankIds: BankId[];
  avgScore: number;
  maxScore: number;
  totalVolume: number;
  illicitVolume: number;
  minDwellMin: number | null;
  primaryTypology: string;
  containsGroundTruthMule: boolean;
  isPureBenignFalsePositive: boolean;
}

export interface ConfusionCounts {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
  merchantFp: number;
  merchantTotal: number;
  precision: number;
  recall: number;
  f1: number;
  fpr: number;
  merchantFpr: number;
  illicitCaughtAmount: number;
  illicitTotalAmount: number;
  innocentFrozenAmount: number;
}

export interface ThresholdCurvePoint {
  threshold: number;
  precision: number;
  recall: number;
  f1: number;
  merchantFpr: number;
}

export interface FreezeSimulation {
  nodeId: string;
  blockedTxIds: Set<string>;
  blockedIllicitAmount: number;
  totalIllicitInGraph: number;
  pctIllicitBlocked: number;
  collateralInnocentAmount: number;
  collateralInnocentAccounts: number;
  downstreamReachedCount: number;
  netUtilityScore: number;
}

export interface AnalysisResult {
  visibilityMode: VisibilityMode;
  siloBankId: BankId;
  threshold: number;
  visibleTransactions: Transaction[];
  scores: Map<string, AccountScore>;
  clusters: DetectedCluster[];
  graphMetrics: ConfusionCounts;
  naiveMetrics: ConfusionCounts;
  curve: ThresholdCurvePoint[];
  optimalFreezeNodeId: string | null;
  optimalFreezePreview: FreezeSimulation | null;
  siloRecallGap: number; // Cross-bank recall minus single-bank recall (always computed)
  consortiumRecallRef: number;
  siloRecallRef: number;
  edgeDwellMap: Map<string, number>; // txId -> dwell minutes from most recent credit to sender
}
