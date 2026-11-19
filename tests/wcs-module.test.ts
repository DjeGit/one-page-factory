/**
 * Tests de la logique SQL du module Wall Color Studio contre une VRAIE base de test.
 * Ignorés si WCS_TEST_DATABASE_URL est absent. JAMAIS la base de production : la base doit avoir reçu les migrations
 * et le seed de la boutique (scripts/test-db.sh le fait sur une base jetable). Tout est annulé (ROLLBACK) à la fin de chaque test.
 *   WCS_TEST_DATABASE_URL=postgres://… npx vitest run tests/wcs-module.test.ts
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool, type PoolClient } from 'pg';
import { advanceJob, approvePanelFile, flagPanelNeedsFix } from '@/app/admin/wallcolorstudio/_lib/production-service';
import { applyFeatures } from '@/app/admin/wallcolorstudio/_lib/features-service';

const URL = process.env.WCS_TEST_DATABASE_URL;
const d = URL ? describe : describe.skip;

d('module Wall Color Studio (base de test)', () => {
  let pool: Pool;
  beforeAll(() => {
    if (/supabase\.(co|com)|pooler\./.test(URL as string)) throw new Error('Refus : cette URL ressemble à une base Supabase. Utilisez une base de test locale.');
    pool = new Pool({ connectionString: URL });
  });
  afterAll(async () => { await pool?.end(); });

  async function tx(fn: (c: PoolClient) => Promise<void>) {
    const c = await pool.connect();
    try { await c.query('begin'); await fn(c); } finally { await c.query('rollback'); c.release(); }
  }
  async function order(c: PoolClient, panels = 2) {
    const o = (await c.query(`insert into public.orders (email, subtotal_cents, total_cents, status) values ('t@example.test', 1000, 1000, 'paid') returning id`)).rows[0].id as string;
    const it = (await c.query(`insert into public.order_items (order_id, name_snapshot, quantity, unit_price_cents, line_total_cents) values ($1, 'x', 1, 1000, 1000) returning id`, [o])).rows[0].id as string;
    const ids: string[] = [];
    for (let n = 1; n <= panels; n++) {
      ids.push((await c.query(`insert into public.order_panels (order_id, order_item_id, panel_no, material_id, format_id, w_cm, h_cm, unit_price_cents, file_status)
        values ($1, $2, $3, 'alu', '30x40', 30, 40, 500, 'rendered') returning id`, [o, it, n])).rows[0].id as string);
    }
    return { o, ids };
  }
  const status = async (c: PoolClient, o: string) => (await c.query('select status from public.orders where id = $1', [o])).rows[0].status as string;

  it('valider tous les fichiers crée les tâches et passe la commande en production', async () => {
    await tx(async (c) => {
      const { o, ids } = await order(c);
      const a = await approvePanelFile(c, ids[0]);
      expect(a.orderStarted).toBe(false);
      expect(await status(c, o)).toBe('paid');
      const b = await approvePanelFile(c, ids[1]);
      expect(b.orderStarted).toBe(true);
      expect(await status(c, o)).toBe('in_production');
      expect((await c.query('select count(*)::int n from public.production_jobs where order_id = $1', [o])).rows[0].n).toBe(2);
      expect((await approvePanelFile(c, ids[1])).code).toBe('forbidden'); // pas de double validation
    });
  });

  it('fichier à corriger : commande en attente du client, rien n\'est lancé', async () => {
    await tx(async (c) => {
      const { o, ids } = await order(c);
      expect((await flagPanelNeedsFix(c, ids[0], 'Image trop floue')).code).toBe('job_updated');
      expect(await status(c, o)).toBe('on_hold');
      expect((await c.query('select count(*)::int n from public.production_jobs where order_id = $1', [o])).rows[0].n).toBe(0);
    });
  });

  it('cycle de fabrication : démarrer, contrôle conforme, commande en contrôle qualité', async () => {
    await tx(async (c) => {
      const { o, ids } = await order(c, 1);
      await approvePanelFile(c, ids[0]);
      const job = (await c.query('select id from public.production_jobs where order_id = $1', [o])).rows[0].id as string;
      expect((await advanceJob(c, job, 'done', { qcPassed: true })).code).toBe('forbidden'); // pas avant « démarrer »
      expect((await advanceJob(c, job, 'start')).code).toBe('job_updated');
      expect((await advanceJob(c, job, 'done', { qcPassed: true })).code).toBe('job_updated');
      expect(await status(c, o)).toBe('quality_check');
    });
  });

  it('contrôle non conforme : réimpression mise en file, commande reste en production', async () => {
    await tx(async (c) => {
      const { o, ids } = await order(c, 1);
      await approvePanelFile(c, ids[0]);
      const job = (await c.query('select id from public.production_jobs where order_id = $1', [o])).rows[0].id as string;
      await advanceJob(c, job, 'start');
      await advanceJob(c, job, 'done', { qcPassed: false, note: 'bulles' });
      const jobs = (await c.query('select status, reprint_of from public.production_jobs where order_id = $1 order by created_at', [o])).rows;
      expect(jobs.map((j) => j.status)).toEqual(['failed', 'queued']);
      expect(jobs[1].reprint_of).toBe(job);
      expect(await status(c, o)).toBe('in_production');
    });
  });

  it('fonctions du site : activation, refus d\'une fonction non prête, désactivation', async () => {
    await tx(async (c) => {
      const before = (await c.query(`select feature from public.site_features where site = 'wallcolorstudio' and enabled`)).rows.map((r) => r.feature as string);
      const wanted = new Set(before); wanted.add('checkout'); wanted.add('blog'); wanted.delete('catalog');
      const r = await applyFeatures(c, wanted);
      expect(r.refused).toContain('checkout');          // checkout n'est pas « ready » dans le seed
      expect(r.changes).toEqual([{ feature: 'catalog', from: true, to: false }]);
      expect((await c.query(`select enabled from public.site_features where feature = 'catalog'`)).rows[0].enabled).toBe(false);
    });
  });
});
