import type { Market } from '@/lib/market';
import { MARKET_HREFLANG, MARKET_ORIGIN } from '@/lib/site-url';

/**
 * Slugs d'URL de catégories traduits par marché (/c/<slug>).
 *
 * La clé reste le slug stocké en base (categories.slug) : il sert de
 * référence interne et ne change jamais. Seule l'URL publique est traduite,
 * pour que chaque domaine expose des adresses dans sa langue
 * (tendpick.es/c/hogar-decoracion, tendpick.com/c/home-living…).
 *
 * Une catégorie absente de cette table (créée plus tard dans l'admin)
 * garde son slug de base sur les trois marchés.
 *
 * Les anciennes URL (slug de base, ou slug d'un autre marché) répondent par
 * une redirection 301 vers l'URL du marché courant : voir
 * app/c/[slug]/page.tsx.
 */
const LOCALIZED: Record<string, Record<Market, string>> = {
  ordinateur: { fr: 'ordinateurs', es: 'ordenadores', uk: 'computers' },
  'instruments-musique': { fr: 'instruments-de-musique', es: 'instrumentos-musicales', uk: 'musical-instruments' },
  son: { fr: 'son', es: 'sonido', uk: 'audio' },
  image: { fr: 'image', es: 'imagen', uk: 'tv-projectors' },
  drone: { fr: 'drones', es: 'drones', uk: 'drones' },
  'imprimante-3d': { fr: 'imprimantes-3d', es: 'impresoras-3d', uk: '3d-printers' },
};

/**
 * Catégories retirées au recentrage de décembre 2026 (Tendpick ne garde que ce que Jerome aime : ordinateur,
 * instruments de musique, son, image, drone, imprimante 3D). Leurs anciennes URL (slug de base ou slug traduit,
 * quel que soit le marché) répondent par une redirection 301 vers /produits au lieu d'une erreur 404.
 */
const RETIRED_CATEGORY_SLUGS = new Set([
  'tech', 'tech-gadgets', 'tecnologia',
  'mode-beaute', 'moda-belleza', 'fashion-beauty',
  'maison-deco', 'hogar-decoracion', 'home-living',
  'sport-bien-etre', 'deporte-bienestar', 'sport-wellness',
  'jeux-jouets', 'juguetes-juegos', 'toys-games',
  'art-design', 'arte-diseno',
  'loisirs', 'loisirs-divertissement', 'ocio-entretenimiento', 'hobbies-leisure',
  'puericulture', 'bebe-puericulture', 'bebe-puericultura', 'baby-nursery',
  'gaming', 'gaming-casino-paris', 'gaming-casino-apuestas', 'gaming-casino-betting',
  'best-of-amazon',
]);

/** Vrai si l'URL de catégorie est celle d'une catégorie retirée (à rediriger vers /produits). */
export function isRetiredCategorySlug(urlSlug: string): boolean {
  return RETIRED_CATEGORY_SLUGS.has(urlSlug);
}

const MARKETS: Market[] = ['fr', 'es', 'uk'];

/** Slug d'URL d'une catégorie pour un marché (repli : slug de base). */
export function localizedCategorySlug(baseSlug: string, market: Market): string {
  return LOCALIZED[baseSlug]?.[market] ?? baseSlug;
}

/** Chemin public d'une catégorie sur un marché : /c/<slug traduit>. */
export function categoryPath(baseSlug: string, market: Market): string {
  return `/c/${localizedCategorySlug(baseSlug, market)}`;
}

/**
 * Retrouve le slug de base d'après un slug d'URL (de n'importe quel marché).
 * Si rien ne correspond, renvoie le slug tel quel (catégorie hors table).
 */
export function baseCategorySlug(urlSlug: string): string {
  for (const [base, byMarket] of Object.entries(LOCALIZED)) {
    if (base === urlSlug || MARKETS.some((m) => byMarket[m] === urlSlug)) return base;
  }
  return urlSlug;
}

/**
 * Canonical + hreflang d'une catégorie : chaque langue pointe vers SON URL.
 *
 * `availableMarkets` = marchés où la catégorie a au moins un produit en ligne
 * (donc où la page existe vraiment : /c/<slug> répond 404 sur les autres).
 * Un hreflang vers une page qui n'existe pas est une erreur pour Google ; on
 * ne déclare donc que les versions qui répondent 200. Sans cette liste
 * (anciens appels), les trois versions sont déclarées. La page courante est
 * toujours déclarée (hreflang auto-référent).
 */
export function categoryAlternates(baseSlug: string, market: Market, availableMarkets?: Market[]) {
  const url = (m: Market) => `${MARKET_ORIGIN[m]}${categoryPath(baseSlug, m)}`;
  const present = new Set<Market>(availableMarkets ?? MARKETS);
  present.add(market);
  const languages: Record<string, string> = {};
  for (const m of MARKETS) {
    if (present.has(m)) languages[MARKET_HREFLANG[m]] = url(m);
  }
  const defaultMarket: Market = present.has('uk') ? 'uk' : MARKETS.find((m) => present.has(m)) ?? market;
  languages['x-default'] = `${MARKET_ORIGIN[defaultMarket]}${categoryPath(baseSlug, defaultMarket)}`;
  return { canonical: url(market), languages };
}
