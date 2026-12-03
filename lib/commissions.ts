/**
 * Commissions d'affiliation : Amazon (barème par catégorie) et AliExpress (taux propre à chaque produit).
 *
 * Amazon Partenaires : le barème officiel n'est lisible que dans Associates Central (compte connecté) et les sites qui le
 * recopient se contredisent (2,5 à 4 % pour l'informatique et le high-tech). Les taux ci-dessous sont donc des ESTIMATIONS
 * prudentes, signalées comme telles à l'écran ; à remplacer par les taux d'Associates Central dès qu'ils sont relevés
 * (une seule ligne à changer ici, ou la variable AMAZON_COMMISSION_OVERRIDES côté serveur, voir `amazonCommission`).
 * AliExpress : le taux réel est renvoyé par l'API pour chaque produit (colonne commission_fr / commission_rate).
 */

/** Taux Amazon estimé par catégorie (fraction : 0.03 = 3 %). */
export const AMAZON_COMMISSION_ESTIMATE: Record<string, number> = {
  ordinateur: 0.03,
  'instruments-musique': 0.03,
  son: 0.03,
  image: 0.03,
  drone: 0.03,
  'imprimante-3d': 0.03,
};

/** Taux de repli pour une catégorie inconnue. */
export const AMAZON_COMMISSION_FALLBACK = 0.03;

/**
 * Taux Amazon d'une catégorie. `overrides` (ex. { drone: 0.04 }) permet d'y mettre les taux réels d'Associates Central sans toucher au code :
 * variable d'environnement AMAZON_COMMISSION_OVERRIDES='{"drone":0.04,"son":0.025}' lue par l'appelant.
 */
export function amazonCommission(categorySlug: string | null | undefined, overrides?: Record<string, number> | null): number {
  const o = categorySlug && overrides ? overrides[categorySlug] : undefined;
  if (typeof o === 'number' && o >= 0 && o <= 1) return o;
  return (categorySlug && AMAZON_COMMISSION_ESTIMATE[categorySlug]) || AMAZON_COMMISSION_FALLBACK;
}

/** Gain estimé pour une vente au prix donné (même devise que le prix, arrondi au centime), ou null si une valeur manque. */
export function earningPerSale(price: number | null | undefined, rate: number | null | undefined): number | null {
  if (price == null || rate == null) return null;
  const p = Number(price);
  const r = Number(rate);
  if (!Number.isFinite(p) || !Number.isFinite(r) || p < 0 || r < 0) return null;
  return Math.round(p * r * 100) / 100;
}

/** Pourcentage lisible : 0.03 → « 3 % », 0.025 → « 2,5 % ». */
export function formatRate(rate: number | null | undefined): string {
  if (rate == null || !Number.isFinite(Number(rate))) return '—';
  const pct = Math.round(Number(rate) * 1000) / 10;
  return `${String(pct).replace('.', ',')} %`;
}

/** Lit AMAZON_COMMISSION_OVERRIDES (JSON) en ignorant tout ce qui n'est pas un taux entre 0 et 1. */
export function parseCommissionOverrides(raw: string | null | undefined): Record<string, number> {
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    return Object.fromEntries(Object.entries(obj).filter(([, v]) => typeof v === 'number' && v >= 0 && v <= 1)) as Record<string, number>;
  } catch {
    return {};
  }
}
