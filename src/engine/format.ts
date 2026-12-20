export function formatINR(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2)}L`;
  if (abs >= 1000) return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
  return `${sign}₹${Math.round(abs)}`;
}

export function formatINRCompact(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 100000) return `₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `₹${Math.round(abs / 1000)}K`;
  return `₹${Math.round(abs)}`;
}

export function formatPct(val: number): string {
  return `${(val * 100).toFixed(1)}%`;
}

export function formatDwell(minutes: number | null): string {
  if (minutes === null) return '—';
  if (minutes < 1) return `${Math.round(minutes * 60)}s`;
  if (minutes < 60) return `${minutes.toFixed(1)}m`;
  return `${(minutes / 60).toFixed(1)}h`;
}

export function formatSimTime(startEpochMs: number, offsetMin: number): string {
  const d = new Date(startEpochMs + offsetMin * 60 * 1000);
  // Display cleanly in IST (UTC+5:30)
  const ist = new Date(d.getTime() + 5.5 * 3600 * 1000);
  const day = ist.getUTCDate();
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][ist.getUTCMonth()];
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const mm = String(ist.getUTCMinutes()).padStart(2, '0');
  return `${day} ${mon} ${hh}:${mm} IST`;
}
