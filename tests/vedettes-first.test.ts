import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/supabase', () => ({ getActiveCategories: vi.fn(), getSupabaseAdmin: vi.fn() }));

import { vedettesFirst } from '@/lib/site-products';

describe('vedettesFirst', () => {
  it('met les vedettes en tête et garde l’ordre du reste', () => {
    const list = [
      { id: 'a', is_vedette: false },
      { id: 'b', is_vedette: true },
      { id: 'c' },
      { id: 'd', is_vedette: true },
    ];
    expect(vedettesFirst(list).map((p) => p.id)).toEqual(['b', 'd', 'a', 'c']);
  });
  it('ne modifie pas la liste d’origine', () => {
    const list = [{ id: 'a' }, { id: 'b', is_vedette: true }];
    vedettesFirst(list);
    expect(list.map((p) => p.id)).toEqual(['a', 'b']);
  });
});
