export type AgeBand = 'unknown' | 'teen' | 'adult';
export function parseBirthDate(value: string, today = new Date()): { date: string; band: AgeBand } | null {
  const date = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [y,m,d] = date.split('-').map(Number);
  const parsed = new Date(Date.UTC(y,m-1,d));
  if (parsed.getUTCFullYear() !== y || parsed.getUTCMonth() !== m-1 || parsed.getUTCDate() !== d || parsed > today) return null;
  let age = today.getUTCFullYear() - y;
  if (today.getUTCMonth()+1 < m || (today.getUTCMonth()+1 === m && today.getUTCDate() < d)) age--;
  if (age > 120) return null;
  return { date, band: age >= 18 ? 'adult' : age >= 16 ? 'teen' : 'unknown' };
}
