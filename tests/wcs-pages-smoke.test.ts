/**
 * Test de fumée des PAGES du module contre une vraie base de test : chaque page est exécutée (sa garde d'accès est
 * simulée) et ne doit déclencher aucune erreur SQL (colonne ou table inexistante…). Ignoré sans WCS_TEST_DATABASE_URL.
 * ÉCRIT des lignes d'exemple dans la base : base de TEST JETABLE uniquement (scripts/test-db.sh).
 */
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/app/admin/admin-guard', () => ({
  isAdminAuthenticated: () => true,
  withAdminAuth: (page: unknown) => page,
}));
vi.mock('next/navigation', () => ({
  redirect: (u: string) => { throw new Error('REDIRECT ' + u); },
  notFound: () => { throw new Error('NOT_FOUND'); },
}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/headers', () => ({ headers: () => new Headers(), cookies: () => ({ get: () => undefined }) }));

const URL = process.env.WCS_TEST_DATABASE_URL;
const d = URL ? describe : describe.skip;
const ORDER = '77777777-7777-7777-7777-777777777777';
const ART = '88888888-8888-8888-8888-888888888888';

d('pages du module (base de test)', () => {
  let pool: Pool;
  beforeAll(async () => {
    if (/supabase\.(co|com)|pooler\./.test(URL as string)) throw new Error('Refus : base Supabase détectée.');
    process.env.WCS_DATABASE_URL = URL;
    process.env.WCS_DATABASE_SSL = 'disable';
    pool = new Pool({ connectionString: URL });
    await pool.query(`insert into public.orders (id, email, subtotal_cents, total_cents, status, paid_at) values ($1, 'smoke@example.test', 3400, 3400, 'paid', now()) on conflict do nothing`, [ORDER]);
    const it = (await pool.query(`insert into public.order_items (order_id, name_snapshot, quantity, unit_price_cents, line_total_cents) values ($1, 'Alu 30x40', 1, 3400, 3400) returning id`, [ORDER])).rows[0].id;
    await pool.query(`insert into public.order_panels (order_id, order_item_id, panel_no, material_id, format_id, w_cm, h_cm, unit_price_cents, dpi_status, dpi_effective) values ($1, $2, 1, 'alu', '30x40', 30, 40, 3400, 'good', 180)`, [ORDER, it]);
    await pool.query(`insert into public.refunds (order_id, amount_cents, reason) values ($1, 500, 'defect')`, [ORDER]);
    await pool.query(`insert into public.order_notes (order_id, body) values ($1, 'note')`, [ORDER]);
    await pool.query(`insert into public.artworks (id, slug, title_es, title_fr, title_en, rights_status) values ($1, 'smoke-art', 'a', 'a', 'a', 'own') on conflict do nothing`, [ART]);
    await pool.query(`insert into public.stock_items (sku, name, category, quantity_on_hand, reorder_threshold) values ('S-1', 'Encre', 'ink', 1, 5) on conflict do nothing`);
    await pool.query(`insert into public.audit_log (actor, action, entity_type) values ('t', 'smoke', 'x')`);
  });
  afterAll(async () => { await pool?.end(); });

  const cases: [string, () => Promise<{ default: (p: any) => unknown }>, any][] = [
    ['tableau de bord', () => import('@/app/admin/wallcolorstudio/page'), {}],
    ['commandes', () => import('@/app/admin/wallcolorstudio/commandes/page'), { searchParams: { q: 'smoke', statut: 'paid' } }],
    ['fiche commande', () => import('@/app/admin/wallcolorstudio/commandes/[id]/page'), { params: { id: ORDER }, searchParams: {} }],
    ['créations', () => import('@/app/admin/wallcolorstudio/creations/page'), { searchParams: {} }],
    ['fiche création', () => import('@/app/admin/wallcolorstudio/creations/[id]/page'), { params: { id: ART }, searchParams: {} }],
    ['nouvelle création', () => import('@/app/admin/wallcolorstudio/creations/nouvelle/page'), { searchParams: {} }],
    ['artistes et collections', () => import('@/app/admin/wallcolorstudio/creations/references/page'), { searchParams: {} }],
    ['produits et prix', () => import('@/app/admin/wallcolorstudio/produits/page'), { searchParams: {} }],
    ['stock', () => import('@/app/admin/wallcolorstudio/stock/page'), { searchParams: {} }],
    ['clients', () => import('@/app/admin/wallcolorstudio/clients/page'), { searchParams: {} }],
    ['production', () => import('@/app/admin/wallcolorstudio/production/page'), { searchParams: {} }],
    ['réglages', () => import('@/app/admin/wallcolorstudio/reglages/page'), { searchParams: {} }],
    ['journal', () => import('@/app/admin/wallcolorstudio/journal/page'), { searchParams: { q: 'smoke' } }],
  ];

  for (const [name, loader, props] of cases) {
    it(`${name} : aucune erreur de base`, async () => {
      const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const mod = await loader();
      const out = await mod.default(props);
      const dbErrors = err.mock.calls.filter((c) => String(c[0]).includes('[wcs-admin]'));
      err.mockRestore();
      expect(dbErrors).toEqual([]);
      // Rend réellement la page en HTML : détecte une erreur dans un sous-composant (clé manquante, champ absent…).
      const html = renderToStaticMarkup(out as any);
      expect(html.length).toBeGreaterThan(200);
      expect(html).not.toContain('Base de données Wall Color Studio non connectée');
      expect(html).not.toContain('répond mal');
    });
  }
});
