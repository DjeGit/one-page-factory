/**
 * Logique SQL de la file de production, SANS dépendance à Next (testable avec une vraie base :
 * opf-module/tests/production-service.test.ts). Chaque fonction s'exécute DANS une transaction fournie par l'appelant.
 * Retourne un code de message (voir _lib/flash.ts) ou 'forbidden' / 'not_found'.
 */
import type { PoolClient } from 'pg';

/** Valide le fichier d'un panneau : crée sa tâche de production et, si tous les panneaux sont validés, passe la commande en production. */
export async function approvePanelFile(c: PoolClient, panelId: string): Promise<{ code: string; orderId?: string; orderStarted?: boolean }> {
  const p = (await c.query(
    `select p.id, p.order_id, p.material_id, p.file_status, o.status as order_status
       from public.order_panels p join public.orders o on o.id = p.order_id
      where p.id = $1 for update of p, o`,
    [panelId],
  )).rows[0];
  if (!p) return { code: 'not_found' };
  if (!['paid', 'file_check', 'on_hold'].includes(p.order_status)) return { code: 'forbidden', orderId: p.order_id };
  if (p.file_status === 'approved') return { code: 'forbidden', orderId: p.order_id };
  await c.query(`update public.order_panels set file_status = 'approved', file_reviewed_at = now(), file_review_message = null where id = $1`, [panelId]);
  // Une seule tâche vivante par panneau (index unique) : on n'en crée une que s'il n'y en a ni en cours ni déjà terminée.
  await c.query(
    `insert into public.production_jobs (order_id, order_panel_id, material_id)
     select $1, $2, $3 where not exists (select 1 from public.production_jobs where order_panel_id = $2 and status in ('queued','in_progress','done'))`,
    [p.order_id, panelId, p.material_id],
  );
  const left = (await c.query(`select count(*)::int as n from public.order_panels where order_id = $1 and file_status <> 'approved'`, [p.order_id])).rows[0].n as number;
  let orderStarted = false;
  if (left === 0) {
    await c.query(`update public.orders set status = 'in_production' where id = $1 and status in ('paid','file_check','on_hold')`, [p.order_id]);
    orderStarted = true;
  }
  return { code: 'job_updated', orderId: p.order_id, orderStarted };
}

/** Fichier à corriger : message visible du client, commande « En attente du client ». */
export async function flagPanelNeedsFix(c: PoolClient, panelId: string, message: string): Promise<{ code: string; orderId?: string }> {
  const p = (await c.query(
    `select p.id, p.order_id, o.status as order_status from public.order_panels p join public.orders o on o.id = p.order_id where p.id = $1 for update of p, o`,
    [panelId],
  )).rows[0];
  if (!p) return { code: 'not_found' };
  if (!['paid', 'file_check', 'on_hold'].includes(p.order_status)) return { code: 'forbidden', orderId: p.order_id };
  await c.query(`update public.order_panels set file_status = 'needs_fix', file_review_message = $2, file_reviewed_at = now() where id = $1`, [panelId, message]);
  await c.query(`update public.orders set status = 'on_hold' where id = $1 and status in ('paid','file_check')`, [p.order_id]);
  return { code: 'job_updated', orderId: p.order_id };
}

export type JobAction = 'start' | 'done' | 'failed' | 'reprint';

/** Avance une tâche de production. `done` exige le résultat du contrôle qualité. */
export async function advanceJob(
  c: PoolClient,
  jobId: string,
  action: JobAction,
  opts: { qcPassed?: boolean; note?: string; assignedTo?: string } = {},
): Promise<{ code: string; orderId?: string }> {
  const j = (await c.query(`select * from public.production_jobs where id = $1 for update`, [jobId])).rows[0];
  if (!j) return { code: 'not_found' };
  const ok = (code = 'job_updated') => ({ code, orderId: j.order_id as string });
  if (action === 'start') {
    if (j.status !== 'queued') return { code: 'forbidden', orderId: j.order_id };
    await c.query(`update public.production_jobs set status = 'in_progress', started_at = now(), attempts = attempts + 1, assigned_to = $2 where id = $1`, [jobId, opts.assignedTo || null]);
    return ok();
  }
  if (action === 'done') {
    if (j.status !== 'in_progress' || typeof opts.qcPassed !== 'boolean') return { code: 'forbidden', orderId: j.order_id };
    if (!opts.qcPassed) {
      // Non conforme : jamais « terminé » avec un défaut. La tâche est close en échec et une réimpression est mise en file.
      await c.query(`update public.production_jobs set status = 'failed', finished_at = now(), qc_passed = false, qc_note = $2, error = $2 where id = $1`, [jobId, opts.note || null]);
      await c.query(`insert into public.production_jobs (order_id, order_panel_id, material_id, reprint_of) values ($1, $2, $3, $4)`, [j.order_id, j.order_panel_id, j.material_id, jobId]);
      return ok();
    }
    await c.query(`update public.production_jobs set status = 'done', finished_at = now(), qc_passed = true, qc_note = $2 where id = $1`, [jobId, opts.note || null]);
    // Tous les panneaux fabriqués ET contrôlés => la commande passe au contrôle qualité final.
    const open = (await c.query(`select count(*)::int as n from public.production_jobs where order_id = $1 and status in ('queued','in_progress')`, [j.order_id])).rows[0].n as number;
    const panels = (await c.query(`select count(*)::int as n from public.order_panels where order_id = $1`, [j.order_id])).rows[0].n as number;
    const done = (await c.query(`select count(distinct order_panel_id)::int as n from public.production_jobs where order_id = $1 and status = 'done' and qc_passed`, [j.order_id])).rows[0].n as number;
    if (open === 0 && done === panels) await c.query(`update public.orders set status = 'quality_check' where id = $1 and status = 'in_production'`, [j.order_id]);
    return ok();
  }
  if (action === 'failed' || action === 'reprint') {
    if (!['queued', 'in_progress'].includes(j.status)) return { code: 'forbidden', orderId: j.order_id };
    await c.query(`update public.production_jobs set status = 'failed', finished_at = now(), qc_passed = false, qc_note = $2, error = $2 where id = $1`, [jobId, opts.note || null]);
    if (action === 'reprint') {
      await c.query(
        `insert into public.production_jobs (order_id, order_panel_id, material_id, reprint_of) values ($1, $2, $3, $4)`,
        [j.order_id, j.order_panel_id, j.material_id, jobId],
      );
    }
    return ok();
  }
  return { code: 'invalid', orderId: j.order_id };
}
