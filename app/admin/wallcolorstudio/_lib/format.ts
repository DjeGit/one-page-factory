/** Formatage pour l'interface d'admin (français, fuseau Europe/Madrid ; la base stocke en UTC). */
const eurFmt = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export function eur(cents: number | string | null | undefined): string {
  if (cents === null || cents === undefined) return '—';
  return eurFmt.format(Number(cents) / 100);
}

const dtFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Madrid' });
const dFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Europe/Madrid' });
export function dt(v: Date | string | null | undefined): string {
  if (!v) return '—';
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : dtFmt.format(d);
}
export function dateOnly(v: Date | string | null | undefined): string {
  if (!v) return '—';
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : dFmt.format(d);
}

/** Centimes -> chaîne éditable « 34,90 ». */
export function centsToInput(cents: number | string): string {
  return (Number(cents) / 100).toFixed(2).replace('.', ',');
}

/** « 34,90 » ou « 34.9 » -> 3490 ; null si invalide. */
export function parseEuroToCents(input: string): number | null {
  const s = input.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

/** Échappe les jokers LIKE (% _ \) d'une recherche saisie par l'utilisateur. */
export function likePattern(q: string): string {
  return '%' + q.trim().toLowerCase().replace(/[\\%_]/g, (c) => '\\' + c) + '%';
}

export function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}
