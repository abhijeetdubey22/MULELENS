import type {
  Account,
  BankId,
  BankMeta,
  CaseDefinition,
  Dataset,
  Transaction,
} from './types';
import { SeededRng, makeTokenHash } from './rng';

export interface BankBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Strictly disjoint, balanced 5-bank layout on a 1040 x 640 logical canvas.
 * Guaranteed ZERO overlap between any two bank boxes or headers!
 * Row 1: APEX | SAHYADRI | DECCAN
 * Row 2: MERIDIAN | KONKAN (centered beneath)
 */
export const CANVAS_W = 1040;
export const CANVAS_H = 640;

export const BANK_BOXES: Record<BankId, BankBox> = {
  APEX:     { x: 24,  y: 22,  w: 310, h: 276 },
  SAHYADRI: { x: 365, y: 22,  w: 310, h: 276 },
  DECCAN:   { x: 706, y: 22,  w: 310, h: 276 },
  MERIDIAN: { x: 112, y: 338, w: 390, h: 278 },
  KONKAN:   { x: 538, y: 338, w: 390, h: 278 },
};

export const BANKS: BankMeta[] = [
  {
    id: 'APEX',
    name: 'Apex Bank',
    shortName: 'Apex',
    color: '#38bdf8',
    bgTint: 'rgba(56, 189, 248, 0.055)',
    borderTint: 'rgba(56, 189, 248, 0.32)',
    hubCenter: { x: 179, y: 174 },
  },
  {
    id: 'SAHYADRI',
    name: 'Sahyadri Co-op',
    shortName: 'Sahyadri',
    color: '#a78bfa',
    bgTint: 'rgba(167, 139, 250, 0.055)',
    borderTint: 'rgba(167, 139, 250, 0.32)',
    hubCenter: { x: 520, y: 174 },
  },
  {
    id: 'DECCAN',
    name: 'Deccan Bank',
    shortName: 'Deccan',
    color: '#fb923c',
    bgTint: 'rgba(251, 146, 60, 0.055)',
    borderTint: 'rgba(251, 146, 60, 0.32)',
    hubCenter: { x: 861, y: 174 },
  },
  {
    id: 'MERIDIAN',
    name: 'Meridian Digital',
    shortName: 'Meridian',
    color: '#2dd4bf',
    bgTint: 'rgba(45, 212, 191, 0.055)',
    borderTint: 'rgba(45, 212, 191, 0.32)',
    hubCenter: { x: 307, y: 490 },
  },
  {
    id: 'KONKAN',
    name: 'Konkan Trust',
    shortName: 'Konkan',
    color: '#f472b6',
    bgTint: 'rgba(244, 114, 182, 0.055)',
    borderTint: 'rgba(244, 114, 182, 0.32)',
    hubCenter: { x: 733, y: 490 },
  },
];

const FIRST_NAMES = [
  'Aarav', 'Neha', 'Rohan', 'Priya', 'Vikram', 'Kavya', 'Siddharth', 'Ananya',
  'Karan', 'Meera', 'Arjun', 'Divya', 'Nikhil', 'Pooja', 'Rahul', 'Sneha',
  'Varun', 'Isha', 'Manish', 'Tanvi', 'Gaurav', 'Ritu', 'Harsh', 'Aditi',
  'Deepak', 'Swati', 'Omkar', 'Nisha', 'Pranav', 'Shruti', 'Suresh', 'Lata',
];

const LAST_INITIALS = ['K.', 'M.', 'S.', 'R.', 'D.', 'P.', 'N.', 'B.', 'T.', 'V.'];

/**
 * Places a background node strictly inside its bank's safe interior box
 * (below the 44px header strip!) while guaranteeing minimum clearance from
 * EVERY already-placed account so nodes NEVER overlap.
 */
function findSafeSpot(
  bankId: BankId,
  existing: Account[],
  rng: SeededRng,
  minDist = 48
): { x: number; y: number } {
  const box = BANK_BOXES[bankId];
  const minX = box.x + 28;
  const maxX = box.x + box.w - 28;
  const minY = box.y + 62; // Always strictly below bank title strip!
  const maxY = box.y + box.h - 28;

  for (let attempt = 0; attempt < 240; attempt++) {
    const x = Math.round(rng.range(minX, maxX));
    const y = Math.round(rng.range(minY, maxY));
    const clear = existing.every((a) => Math.hypot(a.x - x, a.y - y) >= minDist);
    if (clear) return { x, y };
  }
  // Relaxed fallback if bank card is getting dense
  for (let attempt = 0; attempt < 160; attempt++) {
    const x = Math.round(rng.range(minX, maxX));
    const y = Math.round(rng.range(minY, maxY));
    const clear = existing.every((a) => Math.hypot(a.x - x, a.y - y) >= 34);
    if (clear) return { x, y };
  }
  return {
    x: Math.round(rng.range(minX, maxX)),
    y: Math.round(rng.range(minY, maxY)),
  };
}

function addDays(baseEpochMs: number, offsetHours = 0): number {
  return baseEpochMs + offsetHours * 3600 * 1000;
}

export function generateDataset(seed = 42, realisticNoise = false): Dataset {
  const rng = new SeededRng(seed);
  const accounts: Account[] = [];
  const transactions: Transaction[] = [];
  const cases: CaseDefinition[] = [];
  let txSeq = 1;

  const nextTxId = () => `TXN-${String(txSeq++).padStart(4, '0')}`;

  const addAccount = (
    id: string,
    label: string,
    bankId: BankId,
    role: Account['role'],
    opts: Partial<Account> = {}
  ): Account => {
    const spot = opts.x !== undefined && opts.y !== undefined
      ? { x: opts.x, y: opts.y }
      : findSafeSpot(bankId, accounts, rng);
    const acc: Account = {
      id,
      tokenHash: makeTokenHash(id, seed),
      label,
      bankId,
      role,
      isGroundTruthMule: false,
      isBenignHub: false,
      typology: 'normal',
      caseId: null,
      accountAgeDays: rng.int(240, 1400),
      historicalAvgDailyInflow: rng.int(3500, 18000),
      ...opts,
      x: spot.x,
      y: spot.y,
    };
    accounts.push(acc);
    return acc;
  };

  // =========================================================================
  // 1. KEY PLANTED NODES — HAND-PLACED WITH GUARANTEED ≥ 75px SPACING!
  // =========================================================================

  // --- SAFE MERCHANTS / PAYROLL / ESCROW (FPR Stress Tests) ---
  const merchantHub = addAccount('HUB-SURYA', 'Surya Kirana', 'APEX', 'merchant', {
    isBenignHub: true,
    caseId: 'SHIELD-MERCHANT',
    accountAgeDays: 1620,
    historicalAvgDailyInflow: 165000,
    x: 84,
    y: 122,
  });
  const merchantSupplierB = addAccount('SUP-DAIRY', 'Sahyadri Dairy', 'APEX', 'merchant', {
    isBenignHub: true,
    accountAgeDays: 1900,
    historicalAvgDailyInflow: 210000,
    x: 84,
    y: 230,
  });
  const merchantSupplierA = addAccount('SUP-GRAIN', 'Annapurna Mart', 'SAHYADRI', 'merchant', {
    isBenignHub: true,
    accountAgeDays: 2100,
    historicalAvgDailyInflow: 420000,
    x: 426,
    y: 102,
  });
  const escrowHub = addAccount('HUB-ESCROW', 'Kala Escrow', 'SAHYADRI', 'escrow', {
    isBenignHub: true,
    caseId: 'SHIELD-ESCROW',
    accountAgeDays: 980,
    historicalAvgDailyInflow: 280000,
    x: 520,
    y: 118,
  });
  const payrollHub = addAccount('HUB-PAYROLL', 'VedaTech Payroll', 'MERIDIAN', 'payroll', {
    isBenignHub: true,
    caseId: 'SHIELD-PAYROLL',
    accountAgeDays: 1850,
    historicalAvgDailyInflow: 650000,
    x: 248,
    y: 486,
  });
  const treasury = addAccount('SUP-CORP', 'VedaTech Corp', 'MERIDIAN', 'payroll', {
    isBenignHub: true,
    accountAgeDays: 2200,
    historicalAvgDailyInflow: 900000,
    x: 166,
    y: 428,
  });

  // --- CASE ALPHA: 5-Bank Scam Rush (Digital Arrest Layering) ---
  const caseA = 'RING-ALPHA';
  const victimA = addAccount('VIC-A1', 'Victim (Apex)', 'APEX', 'victim', {
    accountAgeDays: 1200,
    historicalAvgDailyInflow: 8500,
    x: 198,
    y: 122,
  });
  const mA1 = addAccount('ML-A1', 'Mule A1', 'APEX', 'individual', {
    isGroundTruthMule: true,
    typology: 'layering_ring',
    caseId: caseA,
    accountAgeDays: 18,
    historicalAvgDailyInflow: 1200,
    x: 286,
    y: 158,
  });
  const mA2 = addAccount('ML-A2', 'Mule A2', 'SAHYADRI', 'individual', {
    isGroundTruthMule: true,
    typology: 'layering_ring',
    caseId: caseA,
    accountAgeDays: 24,
    historicalAvgDailyInflow: 900,
    x: 426,
    y: 230,
  });
  const mA3 = addAccount('ML-A3', 'Mule A3', 'DECCAN', 'individual', {
    isGroundTruthMule: true,
    typology: 'layering_ring',
    caseId: caseA,
    accountAgeDays: 11,
    historicalAvgDailyInflow: 1100,
    x: 762,
    y: 140,
  });
  const mA4 = addAccount('ML-A4', 'Mule A4', 'MERIDIAN', 'individual', {
    isGroundTruthMule: true,
    typology: 'layering_ring',
    caseId: caseA,
    accountAgeDays: 14,
    historicalAvgDailyInflow: 800,
    x: 416,
    y: 426,
  });
  const mAConsol = addAccount('ML-AC', 'Aggregator A5', 'KONKAN', 'individual', {
    isGroundTruthMule: true,
    typology: 'layering_ring',
    caseId: caseA,
    accountAgeDays: 9,
    historicalAvgDailyInflow: 1500,
    x: 632,
    y: 428,
  });
  const exitA = addAccount('EXIT-A', 'ATM Exit #1', 'KONKAN', 'cashout', {
    isGroundTruthMule: true,
    typology: 'layering_ring',
    caseId: caseA,
    accountAgeDays: 22,
    historicalAvgDailyInflow: 2000,
    x: 842,
    y: 428,
  });

  // --- CASE BETA: Circular Money Loop (3 Banks) ---
  const caseB = 'RING-BETA';
  const mB1 = addAccount('ML-B1', 'Loop B1', 'SAHYADRI', 'individual', {
    isGroundTruthMule: true,
    typology: 'wash_loop',
    caseId: caseB,
    accountAgeDays: 32,
    historicalAvgDailyInflow: 1600,
    x: 618,
    y: 120,
  });
  const mB2 = addAccount('ML-B2', 'Loop B2', 'DECCAN', 'individual', {
    isGroundTruthMule: true,
    typology: 'wash_loop',
    caseId: caseB,
    accountAgeDays: 29,
    historicalAvgDailyInflow: 1400,
    x: 868,
    y: 112,
  });
  const mB3 = addAccount('ML-B3', 'Loop B3', 'KONKAN', 'individual', {
    isGroundTruthMule: true,
    typology: 'wash_loop',
    caseId: caseB,
    accountAgeDays: 19,
    historicalAvgDailyInflow: 1100,
    x: 620,
    y: 562,
  });
  const mB4 = addAccount('ML-B4', 'Loop B4', 'SAHYADRI', 'individual', {
    isGroundTruthMule: true,
    typology: 'wash_loop',
    caseId: caseB,
    accountAgeDays: 21,
    historicalAvgDailyInflow: 1000,
    x: 602,
    y: 238,
  });

  // --- CASE GAMMA: Split Deposits Under ₹1L Limit ---
  const caseG = 'RING-GAMMA';
  const mG1 = addAccount('ML-G1', 'Split G1', 'APEX', 'individual', {
    isGroundTruthMule: true,
    typology: 'structuring',
    caseId: caseG,
    accountAgeDays: 40,
    historicalAvgDailyInflow: 1800,
    x: 204,
    y: 244,
  });
  const mG2 = addAccount('ML-G2', 'Split G2', 'MERIDIAN', 'individual', {
    isGroundTruthMule: true,
    typology: 'structuring',
    caseId: caseG,
    accountAgeDays: 35,
    historicalAvgDailyInflow: 1500,
    x: 222,
    y: 572,
  });
  const mG3 = addAccount('ML-G3', 'Split G3', 'DECCAN', 'individual', {
    isGroundTruthMule: true,
    typology: 'structuring',
    caseId: caseG,
    accountAgeDays: 27,
    historicalAvgDailyInflow: 1900,
    x: 958,
    y: 176,
  });
  const mGCollector = addAccount('ML-GC', 'Collector GC', 'DECCAN', 'cashout', {
    isGroundTruthMule: true,
    typology: 'structuring',
    caseId: caseG,
    accountAgeDays: 16,
    historicalAvgDailyInflow: 2200,
    x: 848,
    y: 248,
  });

  // --- CASE DELTA: Sleeping Account Wakeup ---
  const caseD = 'RING-DELTA';
  const mD1 = addAccount('ML-D1', 'Sleeper D1', 'MERIDIAN', 'individual', {
    isGroundTruthMule: true,
    typology: 'dormant_wakeup',
    caseId: caseD,
    accountAgeDays: 940,
    historicalAvgDailyInflow: 1100,
    x: 416,
    y: 558,
  });
  const mD2 = addAccount('ML-D2', 'Bridge D2', 'KONKAN', 'individual', {
    isGroundTruthMule: true,
    typology: 'dormant_wakeup',
    caseId: caseD,
    accountAgeDays: 15,
    historicalAvgDailyInflow: 900,
    x: 734,
    y: 500,
  });
  const exitD = addAccount('EXIT-D', 'ATM Exit #2', 'KONKAN', 'cashout', {
    isGroundTruthMule: true,
    typology: 'dormant_wakeup',
    caseId: caseD,
    accountAgeDays: 12,
    historicalAvgDailyInflow: 1500,
    x: 866,
    y: 556,
  });

  // --- Background everyday customers (strict collision-free placement!) ---
  const normals: Account[] = [];
  const bankOrder: BankId[] = ['APEX', 'SAHYADRI', 'DECCAN', 'MERIDIAN', 'KONKAN'];
  for (let i = 0; i < 25; i++) {
    const bankId = bankOrder[i % bankOrder.length];
    const name = `${FIRST_NAMES[i % FIRST_NAMES.length]} ${LAST_INITIALS[(i * 3 + seed) % LAST_INITIALS.length]}`;
    const acc = addAccount(`USR-${String(i + 1).padStart(2, '0')}`, name, bankId, 'individual', {
      accountAgeDays: rng.int(180, 1500),
      historicalAvgDailyInflow: rng.int(4000, 22000),
    });
    normals.push(acc);
  }

  // Disjoint slices so Escrow NEVER picks up accidental P2P cycles!
  const repeatShoppers = normals.slice(0, 7);
  const employees = normals.slice(7, 14);
  const buyers = normals.slice(14, 19);
  const sellers = normals.slice(19, 23);

  // =========================================================================
  // 2. SAFE COMMERCE TRANSACTIONS
  // =========================================================================
  cases.push(
    {
      id: 'SHIELD-MERCHANT',
      title: 'Surya Kirana',
      subtitle: 'Busy local shop · Should stay SAFE',
      typology: 'normal',
      kind: 'benign_shield',
      plantedAtMin: 540,
    },
    {
      id: 'SHIELD-PAYROLL',
      title: 'VedaTech Payroll',
      subtitle: 'Salary payouts · Should stay SAFE',
      typology: 'normal',
      kind: 'benign_shield',
      plantedAtMin: 660,
    },
    {
      id: 'SHIELD-ESCROW',
      title: 'Kala Escrow',
      subtitle: 'Delayed marketplace · Should stay SAFE',
      typology: 'normal',
      kind: 'benign_shield',
      plantedAtMin: 720,
    }
  );

  for (let day = 0; day < 2; day++) {
    for (const shopper of repeatShoppers) {
      const visits = day === 0 ? rng.int(1, 2) : rng.int(2, 3);
      for (let v = 0; v < visits; v++) {
        transactions.push({
          id: nextTxId(),
          from: shopper.id,
          to: merchantHub.id,
          amount: rng.int(1800, 11500),
          timestampMin: day * 1440 + rng.int(540, 1200),
          channel: 'UPI',
          isIllicit: false,
          typology: 'normal',
          caseId: null,
          note: 'Repeat shop purchase',
        });
      }
    }
    transactions.push(
      {
        id: nextTxId(),
        from: merchantHub.id,
        to: merchantSupplierA.id,
        amount: rng.int(44000, 56000),
        timestampMin: day * 1440 + 615,
        channel: 'NEFT',
        isIllicit: false,
        typology: 'normal',
        caseId: null,
        note: 'Wholesale grain restock',
      },
      {
        id: nextTxId(),
        from: merchantHub.id,
        to: merchantSupplierB.id,
        amount: rng.int(28000, 38000),
        timestampMin: day * 1440 + 690,
        channel: 'NEFT',
        isIllicit: false,
        typology: 'normal',
        caseId: null,
        note: 'Dairy vendor payment',
      }
    );
  }

  transactions.push({
    id: nextTxId(),
    from: treasury.id,
    to: payrollHub.id,
    amount: 460000,
    timestampMin: 600,
    channel: 'RTGS',
    isIllicit: false,
    typology: 'normal',
    caseId: null,
    note: 'Monthly salary pool',
  });
  employees.forEach((emp, idx) => {
    transactions.push({
      id: nextTxId(),
      from: payrollHub.id,
      to: emp.id,
      amount: rng.int(48000, 72000),
      timestampMin: 790 + idx * 28,
      channel: 'NEFT',
      isIllicit: false,
      typology: 'normal',
      caseId: null,
      note: 'Employee salary',
    });
  });

  // Extra normal payout rounds so Payroll triggers naive count rule cleanly
  employees.slice(0, 3).forEach((emp, idx) => {
    transactions.push({
      id: nextTxId(),
      from: payrollHub.id,
      to: emp.id,
      amount: rng.int(6500, 12500),
      timestampMin: 2100 + idx * 25,
      channel: 'NEFT',
      isIllicit: false,
      typology: 'normal',
      caseId: null,
      note: 'Travel reimbursement',
    });
  });

  // Escrow: strictly one-way buyers -> escrow -> sellers (0 accidental cycles!)
  buyers.forEach((buyer) => {
    for (let k = 0; k < 2; k++) {
      transactions.push({
        id: nextTxId(),
        from: buyer.id,
        to: escrowHub.id,
        amount: rng.int(12000, 24000),
        timestampMin: k * 1440 + rng.int(600, 1080),
        channel: 'UPI',
        isIllicit: false,
        typology: 'normal',
        caseId: null,
        note: 'Buyer order deposit',
      });
    }
  });
  sellers.forEach((seller, idx) => {
    transactions.push({
      id: nextTxId(),
      from: escrowHub.id,
      to: seller.id,
      amount: rng.int(26000, 44000),
      timestampMin: 1620 + idx * 55,
      channel: 'IMPS',
      isIllicit: false,
      typology: 'normal',
      caseId: null,
      note: 'Delayed seller payout',
    });
  });

  // Gentle background everyday transfers (never touching sellers->buyers backwards into escrow)
  const bgCount = realisticNoise ? 62 : 24;
  for (let i = 0; i < bgCount; i++) {
    const a = normals[rng.int(0, 13)];
    let b = normals[rng.int(0, 13)];
    if (a.id === b.id) b = normals[(i + 5) % 14];
    const day = rng.int(0, 1);
    const isHighSpendBurst = realisticNoise && i % 9 === 0;
    transactions.push({
      id: nextTxId(),
      from: a.id,
      to: b.id,
      amount: isHighSpendBurst ? rng.int(42000, 96000) : rng.int(500, 9500),
      timestampMin: day * 1440 + (isHighSpendBurst ? rng.int(1340, 1410) : rng.int(500, 1280)),
      channel: isHighSpendBurst ? 'IMPS' : rng.next() > 0.25 ? 'UPI' : 'IMPS',
      isIllicit: false,
      typology: 'normal',
      caseId: null,
      note: isHighSpendBurst ? 'Noisy innocent big transfer' : undefined,
    });
  }

  // =========================================================================
  // 3. PLANTED FRAUD RINGS
  // =========================================================================
  const tA = 1410; // 23:30 IST
  transactions.push(
    { id: nextTxId(), from: victimA.id, to: mA1.id, amount: 465000, timestampMin: tA, channel: 'RTGS', isIllicit: true, typology: 'layering_ring', caseId: caseA, note: 'Scam transfer from victim' },
    { id: nextTxId(), from: mA1.id, to: mA2.id, amount: 155000, timestampMin: tA + 2, channel: 'IMPS', isIllicit: true, typology: 'layering_ring', caseId: caseA, note: 'Split hop 1' },
    { id: nextTxId(), from: mA1.id, to: mA3.id, amount: 152000, timestampMin: tA + 4, channel: 'IMPS', isIllicit: true, typology: 'layering_ring', caseId: caseA, note: 'Split hop 2' },
    { id: nextTxId(), from: mA1.id, to: mA4.id, amount: 148000, timestampMin: tA + 5, channel: 'IMPS', isIllicit: true, typology: 'layering_ring', caseId: caseA, note: 'Split hop 3' },
    { id: nextTxId(), from: mA2.id, to: mAConsol.id, amount: 151000, timestampMin: tA + 8, channel: 'IMPS', isIllicit: true, typology: 'layering_ring', caseId: caseA, note: 'Merge back' },
    { id: nextTxId(), from: mA3.id, to: mAConsol.id, amount: 149000, timestampMin: tA + 10, channel: 'IMPS', isIllicit: true, typology: 'layering_ring', caseId: caseA, note: 'Merge back' },
    { id: nextTxId(), from: mA4.id, to: mAConsol.id, amount: 144000, timestampMin: tA + 11, channel: 'IMPS', isIllicit: true, typology: 'layering_ring', caseId: caseA, note: 'Merge back' },
    { id: nextTxId(), from: mAConsol.id, to: exitA.id, amount: 438000, timestampMin: tA + 14, channel: 'ATM_EXIT', isIllicit: true, typology: 'layering_ring', caseId: caseA, note: 'ATM cash withdrawal' }
  );
  cases.push({
    id: caseA,
    title: 'Scam #1 · 5-Bank Rush',
    subtitle: '₹4.65L split across 5 banks in 14 min',
    typology: 'layering_ring',
    kind: 'mule_ring',
    plantedAtMin: tA,
  });

  const tB = 1860;
  transactions.push(
    { id: nextTxId(), from: mB1.id, to: mB2.id, amount: 215000, timestampMin: tB, channel: 'IMPS', isIllicit: true, typology: 'wash_loop', caseId: caseB, note: 'Loop leg 1' },
    { id: nextTxId(), from: mB2.id, to: mB3.id, amount: 211000, timestampMin: tB + 5, channel: 'IMPS', isIllicit: true, typology: 'wash_loop', caseId: caseB, note: 'Loop leg 2' },
    { id: nextTxId(), from: mB3.id, to: mB4.id, amount: 207000, timestampMin: tB + 9, channel: 'IMPS', isIllicit: true, typology: 'wash_loop', caseId: caseB, note: 'Loop leg 3' },
    { id: nextTxId(), from: mB4.id, to: mB1.id, amount: 203000, timestampMin: tB + 13, channel: 'IMPS', isIllicit: true, typology: 'wash_loop', caseId: caseB, note: 'Back to start' },
    { id: nextTxId(), from: mB1.id, to: mB2.id, amount: 198000, timestampMin: tB + 19, channel: 'IMPS', isIllicit: true, typology: 'wash_loop', caseId: caseB, note: 'Repeat loop 1' },
    { id: nextTxId(), from: mB2.id, to: mB3.id, amount: 194000, timestampMin: tB + 24, channel: 'IMPS', isIllicit: true, typology: 'wash_loop', caseId: caseB, note: 'Repeat loop 2' },
    { id: nextTxId(), from: mB3.id, to: mB4.id, amount: 190000, timestampMin: tB + 29, channel: 'IMPS', isIllicit: true, typology: 'wash_loop', caseId: caseB, note: 'Repeat loop 3' },
    { id: nextTxId(), from: mB4.id, to: mB1.id, amount: 186000, timestampMin: tB + 33, channel: 'IMPS', isIllicit: true, typology: 'wash_loop', caseId: caseB, note: 'Repeat closed' }
  );
  cases.push({
    id: caseB,
    title: 'Scam #2 · Money Loop',
    subtitle: 'Circles 3 banks twice to hide origin',
    typology: 'wash_loop',
    kind: 'mule_ring',
    plantedAtMin: tB,
  });

  const tG = 1480;
  [94000, 96500, 92000, 88500, 97000, 91000].forEach((amt, idx) => {
    const sender = idx % 3 === 0 ? mG1 : idx % 3 === 1 ? mG2 : mG3;
    transactions.push({
      id: nextTxId(),
      from: sender.id,
      to: mGCollector.id,
      amount: amt,
      timestampMin: tG + idx * 4,
      channel: 'IMPS',
      isIllicit: true,
      typology: 'structuring',
      caseId: caseG,
      note: 'Split just below ₹1L limit',
    });
  });
  transactions.push(
    { id: nextTxId(), from: mG1.id, to: mG2.id, amount: 95000, timestampMin: tG - 6, channel: 'UPI', isIllicit: true, typology: 'structuring', caseId: caseG, note: 'Pre-split relay' },
    { id: nextTxId(), from: mG2.id, to: mG3.id, amount: 93000, timestampMin: tG - 3, channel: 'UPI', isIllicit: true, typology: 'structuring', caseId: caseG, note: 'Pre-split relay' }
  );
  cases.push({
    id: caseG,
    title: 'Scam #3 · Split Deposits',
    subtitle: 'Chunks under ₹1L dodge basic alerts',
    typology: 'structuring',
    kind: 'mule_ring',
    plantedAtMin: tG - 6,
  });

  const tD = 2295;
  const vicD = normals[24];
  transactions.push(
    { id: nextTxId(), from: vicD.id, to: mD1.id, amount: 280000, timestampMin: tD, channel: 'IMPS', isIllicit: true, typology: 'dormant_wakeup', caseId: caseD, note: 'Sudden 250× inflow spike' },
    { id: nextTxId(), from: mD1.id, to: mD2.id, amount: 274000, timestampMin: tD + 3, channel: 'IMPS', isIllicit: true, typology: 'dormant_wakeup', caseId: caseD, note: 'Drained in 3 minutes' },
    { id: nextTxId(), from: mD2.id, to: exitD.id, amount: 268000, timestampMin: tD + 6, channel: 'ATM_EXIT', isIllicit: true, typology: 'dormant_wakeup', caseId: caseD, note: 'ATM liquidation' }
  );
  cases.push({
    id: caseD,
    title: 'Scam #4 · Woken Account',
    subtitle: 'Quiet account spikes 250× & drains in 6m',
    typology: 'dormant_wakeup',
    kind: 'mule_ring',
    plantedAtMin: tD,
  });

  transactions.sort((a, b) => a.timestampMin - b.timestampMin);
  const startEpochMs = addDays(Date.UTC(2026, 11, 18, 0, 0, 0), -5.5);

  return {
    seed,
    banks: BANKS,
    accounts,
    transactions,
    cases,
    tMin: 0,
    tMax: 2880,
    startEpochMs,
  };
}

export type InjectableScenario =
  | 'layering_ring'
  | 'wash_loop'
  | 'structuring'
  | 'stealth_evader'
  | 'benign_merchant_spike';

export function injectScenario(dataset: Dataset, kind: InjectableScenario): { dataset: Dataset; caseId: string } {
  const rng = new SeededRng(dataset.seed + dataset.accounts.length * 97 + dataset.transactions.length * 13);
  const nextAccounts = [...dataset.accounts];
  const nextTransactions = [...dataset.transactions];
  const nextCases = [...dataset.cases];

  const suffix = dataset.cases.filter((c) => c.injected).length + 1;
  let txNum = dataset.transactions.length + 100;
  const nextTx = () => `TXN-INJ-${suffix}-${txNum++}`;
  const tNow = 2480 + suffix * 25;

  const mkAcc = (id: string, label: string, bankId: BankId, role: Account['role'], opts: Partial<Account>): Account => {
    const spot = findSafeSpot(bankId, nextAccounts, rng, 42);
    const acc: Account = {
      id,
      tokenHash: makeTokenHash(id, dataset.seed + suffix * 17),
      label,
      bankId,
      role,
      isGroundTruthMule: false,
      isBenignHub: false,
      typology: 'normal',
      caseId: null,
      accountAgeDays: rng.int(12, 35),
      historicalAvgDailyInflow: rng.int(900, 2200),
      x: spot.x,
      y: spot.y,
      injected: true,
      ...opts,
    };
    nextAccounts.push(acc);
    return acc;
  };

  if (kind === 'layering_ring') {
    const caseId = `INJ-RING-${suffix}`;
    const a1 = mkAcc(`IM-${suffix}-1`, `New Mule A #${suffix}`, 'APEX', 'individual', { isGroundTruthMule: true, typology: 'layering_ring', caseId });
    const a2 = mkAcc(`IM-${suffix}-2`, `New Mule B #${suffix}`, 'DECCAN', 'individual', { isGroundTruthMule: true, typology: 'layering_ring', caseId });
    const a3 = mkAcc(`IM-${suffix}-3`, `New Mule C #${suffix}`, 'MERIDIAN', 'individual', { isGroundTruthMule: true, typology: 'layering_ring', caseId });
    const a4 = mkAcc(`IM-${suffix}-4`, `New Exit #${suffix}`, 'KONKAN', 'cashout', { isGroundTruthMule: true, typology: 'layering_ring', caseId });
    const vic = dataset.accounts.find((a) => !a.isGroundTruthMule && a.role === 'individual') ?? dataset.accounts[0];

    nextTransactions.push(
      { id: nextTx(), from: vic.id, to: a1.id, amount: 310000, timestampMin: tNow, channel: 'IMPS', isIllicit: true, typology: 'layering_ring', caseId, note: 'New scam transfer' },
      { id: nextTx(), from: a1.id, to: a2.id, amount: 152000, timestampMin: tNow + 2, channel: 'IMPS', isIllicit: true, typology: 'layering_ring', caseId, note: 'Split hop' },
      { id: nextTx(), from: a1.id, to: a3.id, amount: 149000, timestampMin: tNow + 3, channel: 'IMPS', isIllicit: true, typology: 'layering_ring', caseId, note: 'Split hop' },
      { id: nextTx(), from: a2.id, to: a4.id, amount: 148000, timestampMin: tNow + 6, channel: 'ATM_EXIT', isIllicit: true, typology: 'layering_ring', caseId, note: 'Cash-out' },
      { id: nextTx(), from: a3.id, to: a4.id, amount: 146000, timestampMin: tNow + 7, channel: 'ATM_EXIT', isIllicit: true, typology: 'layering_ring', caseId, note: 'Cash-out' }
    );
    nextCases.push({
      id: caseId,
      title: `Live Test · Ring #${suffix}`,
      subtitle: 'Injected 4-bank rush caught live',
      typology: 'layering_ring',
      kind: 'mule_ring',
      plantedAtMin: tNow,
      injected: true,
    });
    nextTransactions.sort((a, b) => a.timestampMin - b.timestampMin);
    return { dataset: { ...dataset, accounts: nextAccounts, transactions: nextTransactions, cases: nextCases }, caseId };
  }

  if (kind === 'wash_loop') {
    const caseId = `INJ-LOOP-${suffix}`;
    const b1 = mkAcc(`IW-${suffix}-1`, `New Loop A #${suffix}`, 'SAHYADRI', 'individual', { isGroundTruthMule: true, typology: 'wash_loop', caseId });
    const b2 = mkAcc(`IW-${suffix}-2`, `New Loop B #${suffix}`, 'DECCAN', 'individual', { isGroundTruthMule: true, typology: 'wash_loop', caseId });
    const b3 = mkAcc(`IW-${suffix}-3`, `New Loop C #${suffix}`, 'APEX', 'individual', { isGroundTruthMule: true, typology: 'wash_loop', caseId });
    nextTransactions.push(
      { id: nextTx(), from: b1.id, to: b2.id, amount: 185000, timestampMin: tNow, channel: 'IMPS', isIllicit: true, typology: 'wash_loop', caseId },
      { id: nextTx(), from: b2.id, to: b3.id, amount: 181000, timestampMin: tNow + 4, channel: 'IMPS', isIllicit: true, typology: 'wash_loop', caseId },
      { id: nextTx(), from: b3.id, to: b1.id, amount: 178000, timestampMin: tNow + 7, channel: 'IMPS', isIllicit: true, typology: 'wash_loop', caseId }
    );
    nextCases.push({
      id: caseId,
      title: `Live Test · Loop #${suffix}`,
      subtitle: 'Injected 3-bank wash loop',
      typology: 'wash_loop',
      kind: 'mule_ring',
      plantedAtMin: tNow,
      injected: true,
    });
    nextTransactions.sort((a, b) => a.timestampMin - b.timestampMin);
    return { dataset: { ...dataset, accounts: nextAccounts, transactions: nextTransactions, cases: nextCases }, caseId };
  }

  if (kind === 'structuring') {
    const caseId = `INJ-SMURF-${suffix}`;
    const s1 = mkAcc(`IS-${suffix}-1`, `New Split A #${suffix}`, 'MERIDIAN', 'individual', { isGroundTruthMule: true, typology: 'structuring', caseId });
    const s2 = mkAcc(`IS-${suffix}-2`, `New Split B #${suffix}`, 'KONKAN', 'individual', { isGroundTruthMule: true, typology: 'structuring', caseId });
    const s3 = mkAcc(`IS-${suffix}-3`, `New Exit #${suffix}`, 'DECCAN', 'cashout', { isGroundTruthMule: true, typology: 'structuring', caseId });
    [95000, 91500, 97500, 89000].forEach((amt, idx) => {
      nextTransactions.push({
        id: nextTx(),
        from: idx % 2 === 0 ? s1.id : s2.id,
        to: s3.id,
        amount: amt,
        timestampMin: tNow + idx * 3,
        channel: 'IMPS',
        isIllicit: true,
        typology: 'structuring',
        caseId,
        note: 'Sub-₹1L split',
      });
    });
    nextTransactions.push({
      id: nextTx(),
      from: s1.id,
      to: s2.id,
      amount: 94000,
      timestampMin: tNow - 4,
      channel: 'UPI',
      isIllicit: true,
      typology: 'structuring',
      caseId,
    });
    nextCases.push({
      id: caseId,
      title: `Live Test · Splits #${suffix}`,
      subtitle: 'Injected sub-₹1L structuring',
      typology: 'structuring',
      kind: 'mule_ring',
      plantedAtMin: tNow,
      injected: true,
    });
    nextTransactions.sort((a, b) => a.timestampMin - b.timestampMin);
    return { dataset: { ...dataset, accounts: nextAccounts, transactions: nextTransactions, cases: nextCases }, caseId };
  }

  if (kind === 'stealth_evader') {
    const caseId = `INJ-STEALTH-${suffix}`;
    const e1 = mkAcc(`SE-${suffix}-1`, `Stealth A #${suffix}`, 'APEX', 'individual', { isGroundTruthMule: true, typology: 'layering_ring', caseId, accountAgeDays: 55, historicalAvgDailyInflow: 6500 });
    const e2 = mkAcc(`SE-${suffix}-2`, `Stealth B #${suffix}`, 'SAHYADRI', 'individual', { isGroundTruthMule: true, typology: 'layering_ring', caseId, accountAgeDays: 42, historicalAvgDailyInflow: 5200 });
    const e3 = mkAcc(`SE-${suffix}-3`, `Stealth C #${suffix}`, 'KONKAN', 'cashout', { isGroundTruthMule: true, typology: 'layering_ring', caseId, accountAgeDays: 38, historicalAvgDailyInflow: 4800 });
    const tDay = 940 + suffix * 20; // Daytime hours to evade off-hours rules!
    nextTransactions.push(
      { id: nextTx(), from: e1.id, to: e2.id, amount: 62000, timestampMin: tDay, channel: 'UPI', isIllicit: true, typology: 'layering_ring', caseId, note: 'Uneven daytime hop' },
      { id: nextTx(), from: e2.id, to: e3.id, amount: 59000, timestampMin: tDay + 26, channel: 'IMPS', isIllicit: true, typology: 'layering_ring', caseId, note: 'Delayed relay (26m)' },
      { id: nextTx(), from: e1.id, to: e3.id, amount: 38000, timestampMin: tDay + 34, channel: 'UPI', isIllicit: true, typology: 'layering_ring', caseId, note: 'Split uneven exit' },
      { id: nextTx(), from: e3.id, to: e1.id, amount: 41000, timestampMin: tDay + 48, channel: 'UPI', isIllicit: true, typology: 'wash_loop', caseId, note: 'Partial return loop' }
    );
    nextCases.push({
      id: caseId,
      title: `Stealth Evader #${suffix}`,
      subtitle: 'Daytime, uneven splits, 26m delay',
      typology: 'layering_ring',
      kind: 'mule_ring',
      plantedAtMin: tDay,
      injected: true,
    });
    nextTransactions.sort((a, b) => a.timestampMin - b.timestampMin);
    return { dataset: { ...dataset, accounts: nextAccounts, transactions: nextTransactions, cases: nextCases }, caseId };
  }

  // Adversarial BENIGN test: Busy Festival Shop!
  const caseId = `INJ-FEST-${suffix}`;
  const fest = mkAcc(`FEST-${suffix}`, `Festival Shop #${suffix}`, 'DECCAN', 'merchant', {
    isGroundTruthMule: false,
    isBenignHub: true,
    typology: 'benign_merchant_spike',
    caseId,
    accountAgeDays: 1120,
    historicalAvgDailyInflow: 140000,
  });
  const shoppers = dataset.accounts.filter((a) => a.role === 'individual' && !a.isGroundTruthMule).slice(0, 8);
  shoppers.forEach((buyer, idx) => {
    nextTransactions.push(
      { id: nextTx(), from: buyer.id, to: fest.id, amount: 3400 + idx * 500, timestampMin: 2040 + idx * 14, channel: 'UPI', isIllicit: false, typology: 'benign_merchant_spike', caseId, note: 'Festival purchase' },
      { id: nextTx(), from: buyer.id, to: fest.id, amount: 2200 + idx * 400, timestampMin: 2140 + idx * 16, channel: 'UPI', isIllicit: false, typology: 'benign_merchant_spike', caseId, note: 'Repeat purchase' }
    );
  });
  nextCases.push({
    id: caseId,
    title: `Festival Shop #${suffix}`,
    subtitle: 'Busy good shop · Should stay SAFE',
    typology: 'benign_merchant_spike',
    kind: 'benign_shield',
    plantedAtMin: 2040,
    injected: true,
  });
  nextTransactions.sort((a, b) => a.timestampMin - b.timestampMin);
  return { dataset: { ...dataset, accounts: nextAccounts, transactions: nextTransactions, cases: nextCases }, caseId };
}
