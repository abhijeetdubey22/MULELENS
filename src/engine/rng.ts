/**
 * Deterministic PRNG (Mulberry32) so synthetic datasets and evaluation metrics
 * are 100% reproducible across sessions and judges' reviews.
 */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

/**
 * Generates a deterministic HMAC-style salted privacy token alias representing
 * cross-bank zero-PII account matching (inspired by DPIP tokenized signals).
 */
export function makeTokenHash(accountId: string, saltSeed: number): string {
  let h1 = 0x811c9dc5 ^ saltSeed;
  let h2 = 0x9e3779b1 ^ (saltSeed * 31);
  const input = `${accountId}::CONSORTIUM_SALT_v2`;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `TK-${hex1.slice(0, 4).toUpperCase()}-${hex2.slice(0, 4).toUpperCase()}`;
}
