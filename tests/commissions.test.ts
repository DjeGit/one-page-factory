import { describe, it, expect } from 'vitest';
import { AMAZON_COMMISSION_ESTIMATE, amazonCommission, earningPerSale, formatRate, parseCommissionOverrides } from '../lib/commissions';
import { TREND_CATEGORIES } from '../lib/trends';

describe('commissions', () => {
  it('toutes les catégories du site ont une estimation Amazon', () => {
    for (const c of TREND_CATEGORIES) expect(AMAZON_COMMISSION_ESTIMATE[c.slug]).toBeGreaterThan(0);
  });
  it('amazonCommission : estimation, surcharge valide, surcharge invalide ignorée, catégorie inconnue', () => {
    expect(amazonCommission('drone')).toBe(0.03);
    expect(amazonCommission('drone', { drone: 0.045 })).toBe(0.045);
    expect(amazonCommission('drone', { drone: 4 })).toBe(0.03);
    expect(amazonCommission('inconnue')).toBe(0.03);
    expect(amazonCommission(null)).toBe(0.03);
  });
  it('earningPerSale : prix × taux au centime, null si une valeur manque ou est absurde', () => {
    expect(earningPerSale(599, 0.03)).toBe(17.97);
    expect(earningPerSale(562.03, 0.045)).toBe(25.29);
    expect(earningPerSale(null, 0.03)).toBeNull();
    expect(earningPerSale(100, null)).toBeNull();
    expect(earningPerSale(-5, 0.03)).toBeNull();
  });
  it('formatRate : format français', () => {
    expect(formatRate(0.03)).toBe('3 %');
    expect(formatRate(0.025)).toBe('2,5 %');
    expect(formatRate(null)).toBe('—');
  });
  it('parseCommissionOverrides : JSON valide filtré, le reste donne {}', () => {
    expect(parseCommissionOverrides('{"drone":0.04,"son":"x","image":2}')).toEqual({ drone: 0.04 });
    expect(parseCommissionOverrides('pas du json')).toEqual({});
    expect(parseCommissionOverrides('[1,2]')).toEqual({});
    expect(parseCommissionOverrides(undefined)).toEqual({});
  });
});
