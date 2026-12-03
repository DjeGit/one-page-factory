import { describe, it, expect } from 'vitest';
import { baseCategorySlug, categoryAlternates, categoryPath, isRetiredCategorySlug, localizedCategorySlug } from '@/lib/category-slugs';

const BASES = ['ordinateur', 'instruments-musique', 'son', 'image', 'drone', 'imprimante-3d'];

describe('category-slugs', () => {
  it('traduit le slug selon le marché', () => {
    expect(localizedCategorySlug('ordinateur', 'es')).toBe('ordenadores');
    expect(localizedCategorySlug('ordinateur', 'uk')).toBe('computers');
    expect(localizedCategorySlug('ordinateur', 'fr')).toBe('ordinateurs');
    expect(categoryPath('son', 'es')).toBe('/c/sonido');
  });

  it('garde le slug de base pour une catégorie inconnue', () => {
    expect(localizedCategorySlug('nouvelle-categorie', 'es')).toBe('nouvelle-categorie');
    expect(baseCategorySlug('nouvelle-categorie')).toBe('nouvelle-categorie');
  });

  it("retrouve le slug de base depuis n'importe quel slug de marché", () => {
    expect(baseCategorySlug('ordenadores')).toBe('ordinateur');
    expect(baseCategorySlug('computers')).toBe('ordinateur');
    expect(baseCategorySlug('ordinateur')).toBe('ordinateur');
    expect(baseCategorySlug('impresoras-3d')).toBe('imprimante-3d');
    expect(baseCategorySlug('tv-projectors')).toBe('image');
  });

  it('les 6 catégories ont une URL par marché', () => {
    expect(categoryPath('instruments-musique', 'fr')).toBe('/c/instruments-de-musique');
    expect(categoryPath('instruments-musique', 'es')).toBe('/c/instrumentos-musicales');
    expect(categoryPath('imprimante-3d', 'fr')).toBe('/c/imprimantes-3d');
    expect(categoryPath('imprimante-3d', 'es')).toBe('/c/impresoras-3d');
    expect(categoryPath('image', 'fr')).toBe('/c/image');
    expect(categoryPath('image', 'es')).toBe('/c/imagen');
    expect(categoryPath('drone', 'es')).toBe('/c/drones');
  });

  it('les anciennes catégories (recentrage de décembre 2026) sont reconnues, les nouvelles non', () => {
    for (const old of ['tech', 'tech-gadgets', 'tecnologia', 'maison-deco', 'hogar-decoracion', 'puericulture', 'baby-nursery', 'gaming', 'gaming-casino-paris', 'jeux-jouets', 'juguetes-juegos', 'best-of-amazon']) {
      expect(isRetiredCategorySlug(old), old).toBe(true);
    }
    for (const b of BASES) {
      expect(isRetiredCategorySlug(b), b).toBe(false);
      for (const m of ['fr', 'es', 'uk'] as const) expect(isRetiredCategorySlug(localizedCategorySlug(b, m)), `${b}/${m}`).toBe(false);
    }
  });

  it('hreflang : chaque langue pointe vers sa propre URL', () => {
    const alt = categoryAlternates('ordinateur', 'es');
    expect(alt.canonical).toBe('https://tendpick.es/c/ordenadores');
    expect(alt.languages.fr).toBe('https://tendpick.fr/c/ordinateurs');
    expect(alt.languages.en).toBe('https://tendpick.com/c/computers');
    expect(alt.languages['x-default']).toBe('https://tendpick.com/c/computers');
  });

  it('les slugs traduits sont uniques par marché', () => {
    for (const m of ['fr', 'es', 'uk'] as const) {
      const slugs = BASES.map((b) => localizedCategorySlug(b, m));
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it("hreflang : on ne déclare que les marchés où la page existe (les autres répondent 404)", () => {
    const alt = categoryAlternates('ordinateur', 'fr', ['fr']);
    expect(alt.languages).toEqual({
      fr: 'https://tendpick.fr/c/ordinateurs',
      'x-default': 'https://tendpick.fr/c/ordinateurs',
    });
    const two = categoryAlternates('son', 'es', ['es', 'uk']);
    expect(Object.keys(two.languages).sort()).toEqual(['en', 'es', 'x-default']);
    expect(two.languages['x-default']).toBe('https://tendpick.com/c/audio');
  });

  it('hreflang : la page courante est toujours déclarée (auto-référence)', () => {
    const alt = categoryAlternates('son', 'es', []);
    expect(alt.languages.es).toBe('https://tendpick.es/c/sonido');
    expect(alt.canonical).toBe('https://tendpick.es/c/sonido');
  });
});
