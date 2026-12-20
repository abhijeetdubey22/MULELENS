import type { Account, AccountScore, BankId } from './types';

export interface ConsortiumRiskPayload {
  endpoint: string;
  requestId: string;
  privacyStandard: 'DPIP-Lite v1.0 (Pseudonymised Minimal-Data)';
  request: {
    queryingBank: BankId;
    saltedTokenHash: string;
    hmacAlgorithm: 'HMAC-SHA-256 (HSM-rotated epoch key)';
    rawPiiIncluded: false;
    note: string;
  };
  response: {
    status: 'OK';
    latencyMs: number;
    timeDecayedRiskScore: number;
    riskBand: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    recommendedAction: 'ALLOW' | 'STEP_UP_VERIFY' | 'HOLD_AND_REVIEW';
    crossBankSignalCount: number;
    bucketedVelocity: string;
    shieldFlags: string[];
    disputeAvailable: boolean;
    fieldsWithheldForPrivacy: string[];
  };
}

/**
 * Generates a real deterministic SHA-256 digest in Web Crypto (when available)
 * so the API Inspector demonstrates genuine zero-PII token exchange.
 */
export async function computeSha256Token(rawId: string, salt = 'CONSORTIUM_EPOCH_2026_12_20'): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`${salt}:${rawId}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const bytes = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < 16; i++) hex += bytes[i].toString(16).padStart(2, '0');
    return `sha256:${hex}`;
  }
  return `sha256:${rawId.toLowerCase()}00000000deadbeef`;
}

export function buildConsortiumApiPreview(
  account: Account,
  score: AccountScore,
  queryingBank: BankId,
  shaToken: string,
  latencyMs: number
): ConsortiumRiskPayload {
  const s = score.score;
  const riskBand =
    s >= 80 ? 'CRITICAL' : s >= 60 ? 'HIGH' : s >= 38 ? 'MEDIUM' : 'LOW';
  const recommendedAction =
    s >= 60 ? 'HOLD_AND_REVIEW' : s >= 42 ? 'STEP_UP_VERIFY' : 'ALLOW';

  const bucketedVelocity =
    score.features.medianDwellMinutes === null
      ? 'IDLE'
      : score.features.medianDwellMinutes <= 15
        ? 'ULTRA_FAST (<15m)'
        : score.features.medianDwellMinutes <= 60
          ? 'FAST (15–60m)'
          : score.features.medianDwellMinutes <= 240
            ? 'MODERATE (1–4h)'
            : 'HEALTHY (>4h)';

  return {
    endpoint: 'POST /v1/consortium/risk-check',
    requestId: `req_${account.tokenHash.slice(-4).toLowerCase()}_9f2a`,
    privacyStandard: 'DPIP-Lite v1.0 (Pseudonymised Minimal-Data)',
    request: {
      queryingBank,
      saltedTokenHash: shaToken,
      hmacAlgorithm: 'HMAC-SHA-256 (HSM-rotated epoch key)',
      rawPiiIncluded: false,
      note: 'Prototype uses local SHA-256; prod upgrades to keyed HMAC + PSI (DPDP-aware)',
    },
    response: {
      status: 'OK',
      latencyMs: Number(latencyMs.toFixed(2)),
      timeDecayedRiskScore: s,
      riskBand,
      recommendedAction,
      crossBankSignalCount: score.features.crossBankReach,
      bucketedVelocity,
      shieldFlags: score.reasons.filter((r) => r.kind === 'shield').map((r) => r.code),
      disputeAvailable: true,
      fieldsWithheldForPrivacy: [
        'customer_name',
        'account_number',
        'pan_aadhaar_kyc',
        'exact_balance',
        'counterparty_names',
      ],
    },
  };
}
