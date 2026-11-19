/**
 * Appels du module OPF vers la boutique Wall Color Studio (même serveur, processus PM2 distinct, port 3100).
 * Le module n'a NI la clé Stripe NI la clé service Supabase de la boutique : tout ce qui en a besoin passe par les routes
 * internes de la boutique (app/api/internal/*), authentifiées par un secret partagé.
 *
 * Variables (à ajouter à .env.local ET à ENV_ALLOWLIST d'ecosystem.config.js d'OPF) :
 *   WCS_SHOP_URL          URL interne de la boutique (défaut http://127.0.0.1:3100). Jamais l'adresse publique.
 *   WCS_INTERNAL_API_KEY  même valeur que INTERNAL_API_KEY dans l'environnement de la BOUTIQUE (>= 32 caractères).
 *                         Nom volontairement distinct : OPF a déjà un INTERNAL_API_KEY (pipeline Keepa/n8n) qu'il ne faut pas
 *                         réutiliser, pour ne jamais donner à la boutique un secret qui protège Tendpick.
 */
export class WcsShopError extends Error {
  constructor(readonly kind: 'not_configured' | 'unreachable' | 'rejected', readonly status?: number, readonly code?: string) {
    super(`wcs-shop:${kind}${status ? `:${status}` : ''}${code ? `:${code}` : ''}`);
    this.name = 'WcsShopError';
  }
}

export function isShopApiConfigured(): boolean {
  return (process.env.WCS_INTERNAL_API_KEY ?? '').length >= 32;
}

export async function callShop<T = unknown>(path: string, init: { method?: 'GET' | 'POST'; body?: unknown } = {}): Promise<T> {
  const key = process.env.WCS_INTERNAL_API_KEY ?? '';
  if (key.length < 32) throw new WcsShopError('not_configured');
  const base = (process.env.WCS_SHOP_URL || 'http://127.0.0.1:3100').replace(/\/+$/, '');
  if (!path.startsWith('/api/internal/')) throw new WcsShopError('rejected', undefined, 'bad_path');
  let res: Response;
  try {
    res = await fetch(base + path, {
      method: init.method ?? 'GET',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new WcsShopError('unreachable');
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string } & Record<string, unknown>;
  if (!res.ok) throw new WcsShopError('rejected', res.status, typeof data.error === 'string' ? data.error : undefined);
  return data as T;
}
