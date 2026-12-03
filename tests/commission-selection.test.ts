import { describe, it, expect } from 'vitest';
// @ts-expect-error module .mjs sans types
import { planCommission } from '../scripts/aliexpress/commission.mjs';

const cand = { price_fr: 562.03 };
const detail = (o = {}) => ({ promotionLink: 'https://s.click.aliexpress.com/e/_x', commissionRate: 0.065, price: 560, currency: 'EUR', ...o });

describe('planCommission', () => {
  it('met à jour commission_fr avec le taux de l\'API', () => {
    const p = planCommission(cand, detail());
    expect(p.action).toBe('update');
    expect(p.patch).toEqual({ commission_fr: 0.065 });
    expect(p.warnings).toEqual([]);
  });
  it('produit introuvable ou sans lien affilié : indisponible', () => {
    expect(planCommission(cand, null).action).toBe('unavailable');
    expect(planCommission(cand, detail({ promotionLink: null })).action).toBe('unavailable');
  });
  it('taux absent, nul ou hors plage : rien n\'est écrit', () => {
    for (const r of [null, undefined, 0, 7, NaN]) expect(planCommission(cand, detail({ commissionRate: r })).action).toBe('no-rate');
  });
  it('prix de l\'API très différent : avertissement mais taux gardé ; devise autre : pas de comparaison', () => {
    expect(planCommission(cand, detail({ price: 120 })).warnings).toHaveLength(1);
    expect(planCommission(cand, detail({ price: 120, currency: 'GBP' })).warnings).toEqual([]);
  });
});
