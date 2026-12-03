// Commission AliExpress d'un produit de la sélection (fonction pure, testée sans réseau ni base).
import { priceGap } from '../pipeline/gates.mjs';

/**
 * @param {object} candidate ligne trend_candidates (price_fr = prix AliExpress relevé lors de la sélection)
 * @param {object|null} detail réponse de getProductForMarket(id, 'fr') : { commissionRate, price, currency, promotionLink }
 * @returns {{action:'update'|'unavailable'|'no-rate', patch?:object, warnings:string[], reasons:string[]}}
 */
export function planCommission(candidate, detail) {
  const warnings = [];
  if (!detail || !detail.promotionLink) return { action: 'unavailable', warnings, reasons: ['produit introuvable pour la France (ou hors programme affilié)'] };
  const rate = Number(detail.commissionRate);
  if (detail.commissionRate == null || !Number.isFinite(rate) || rate <= 0 || rate > 1) {
    return { action: 'no-rate', warnings, reasons: [`taux de commission absent ou illisible (${detail.commissionRate})`] };
  }
  const gap = detail.currency === 'EUR' ? priceGap(candidate.price_fr, detail.price) : null;
  if (gap != null && gap > 0.4) warnings.push(`prix de l'API (${detail.price} €) très différent de celui de la sélection (${candidate.price_fr} €) : vérifier la variante`);
  return { action: 'update', patch: { commission_fr: Math.round(rate * 10000) / 10000 }, warnings, reasons: [] };
}
