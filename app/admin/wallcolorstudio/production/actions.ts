'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/app/admin/wallcolorstudio/_lib/guard';
import { withTransaction } from '@/lib/wcs-db';
import { audit, setActor } from '@/app/admin/wallcolorstudio/_lib/audit';
import { errorCode } from '@/app/admin/wallcolorstudio/_lib/errors';
import { flashRedirect } from '@/app/admin/wallcolorstudio/_lib/flash';
import { advanceJob, approvePanelFile, flagPanelNeedsFix } from '@/app/admin/wallcolorstudio/_lib/production-service';

const uuid = z.string().uuid();
const BACK = '/admin/wallcolorstudio/production';
const raw = (fd: FormData) => Object.fromEntries(fd.entries());

export async function approveFileAction(fd: FormData) {
  requireAdmin();
  const p = z.object({ panelId: uuid }).safeParse(raw(fd));
  if (!p.success) flashRedirect(BACK, 'invalid');
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      await setActor(c);
      const r = await approvePanelFile(c, p.data.panelId);
      if (r.code === 'job_updated') await audit(c, { action: 'panel.file_approved', entityType: 'order_panel', entityId: p.data.panelId, after: { order_id: r.orderId, order_started: r.orderStarted } });
      return r.code;
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(BACK);
  flashRedirect(BACK, code);
}

export async function flagFileAction(fd: FormData) {
  requireAdmin();
  const p = z.object({ panelId: uuid, message: z.string().trim().min(5).max(600) }).safeParse(raw(fd));
  if (!p.success) flashRedirect(BACK, 'invalid');
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      await setActor(c);
      const r = await flagPanelNeedsFix(c, p.data.panelId, p.data.message);
      if (r.code === 'job_updated') await audit(c, { action: 'panel.file_needs_fix', entityType: 'order_panel', entityId: p.data.panelId, after: { order_id: r.orderId } });
      return r.code;
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(BACK);
  flashRedirect(BACK, code);
}

export async function advanceJobAction(fd: FormData) {
  requireAdmin();
  const p = z
    .object({
      jobId: uuid,
      action: z.enum(['start', 'done', 'failed', 'reprint']),
      qc: z.enum(['pass', 'fail']).optional(),
      note: z.string().trim().max(500).optional(),
      assignedTo: z.string().trim().max(60).optional(),
    })
    .safeParse(raw(fd));
  if (!p.success) flashRedirect(BACK, 'invalid');
  const v = p.data;
  if (v.action === 'done' && !v.qc) flashRedirect(BACK, 'invalid');
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      await setActor(c);
      const r = await advanceJob(c, v.jobId, v.action, { qcPassed: v.qc === 'pass', note: v.note, assignedTo: v.assignedTo });
      if (r.code === 'job_updated') await audit(c, { action: `job.${v.action}`, entityType: 'production_job', entityId: v.jobId, after: { order_id: r.orderId, qc: v.qc ?? null } });
      return r.code;
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(BACK);
  flashRedirect(BACK, code);
}
