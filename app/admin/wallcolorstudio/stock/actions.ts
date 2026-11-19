'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/app/admin/wallcolorstudio/_lib/guard';
import { withTransaction } from '@/lib/wcs-db';
import { audit } from '@/app/admin/wallcolorstudio/_lib/audit';
import { errorCode } from '@/app/admin/wallcolorstudio/_lib/errors';
import { flashRedirect } from '@/app/admin/wallcolorstudio/_lib/flash';

const PATH = '/admin/wallcolorstudio/stock';
const uuid = z.string().uuid();
const dec = (min: number, max: number) =>
  z.string().trim().regex(/^-?\d{1,9}([.,]\d{1,2})?$/).transform((s) => Number(s.replace(',', '.'))).refine((n) => n >= min && n <= max);

export async function createStockItemAction(fd: FormData) {
  requireAdmin();
  const p = z
    .object({
      sku: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/),
      name: z.string().trim().min(1).max(160),
      category: z.enum(['substrate', 'ink', 'paper', 'vinyl', 'resin', 'packaging', 'hardware', 'other']),
      unit: z.string().trim().min(1).max(20),
      threshold: dec(0, 1_000_000),
      supplier: z.string().trim().max(160).optional(),
    })
    .safeParse(Object.fromEntries(fd.entries()));
  if (!p.success) flashRedirect(PATH, 'invalid');
  const v = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const r = (await c.query('insert into public.stock_items (sku, name, category, unit, reorder_threshold, supplier) values ($1,$2,$3,$4,$5,$6) returning id', [v.sku, v.name, v.category, v.unit, v.threshold, v.supplier || null])).rows[0];
      await audit(c, { action: 'stock_item.create', entityType: 'stock_item', entityId: r.id, after: v });
      return 'created';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(PATH);
  flashRedirect(PATH, code);
}

/** Seuils d'alerte modifiables en lot. */
export async function saveThresholdsAction(fd: FormData) {
  requireAdmin();
  const ids = fd.getAll('id').map(String);
  if (!ids.length || !ids.every((i) => uuid.safeParse(i).success)) flashRedirect(PATH, 'invalid');
  const rows: { id: string; t: number; act: boolean }[] = [];
  for (const id of ids) {
    const t = dec(0, 1_000_000).safeParse(String(fd.get(`t__${id}`) ?? ''));
    if (!t.success) flashRedirect(PATH, 'invalid');
    rows.push({ id, t: t.data, act: fd.has(`act__${id}`) });
  }
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      for (const r of rows) {
        const cur = (await c.query('select reorder_threshold::float as t, active from public.stock_items where id = $1 for update', [r.id])).rows[0];
        if (!cur || (cur.t === r.t && cur.active === r.act)) continue;
        await c.query('update public.stock_items set reorder_threshold = $2, active = $3 where id = $1', [r.id, r.t, r.act]);
        await audit(c, { action: 'stock_item.update', entityType: 'stock_item', entityId: r.id, before: cur, after: { t: r.t, active: r.act } });
      }
      return 'saved';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(PATH);
  flashRedirect(PATH, code);
}

/** Mouvement de stock : entrée (+) ou sortie (−). La quantité en stock est mise à jour par un trigger de la base. */
export async function recordMovementAction(fd: FormData) {
  requireAdmin();
  const p = z
    .object({
      itemId: uuid,
      delta: dec(-1_000_000, 1_000_000).refine((n) => n !== 0),
      reason: z.enum(['purchase', 'consumption', 'adjustment', 'waste', 'return', 'inventory']),
      note: z.string().trim().max(300).optional(),
    })
    .safeParse(Object.fromEntries(fd.entries()));
  if (!p.success) flashRedirect(PATH, 'invalid');
  const v = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const ok = (await c.query('select 1 from public.stock_items where id = $1', [v.itemId])).rowCount;
      if (!ok) return 'not_found';
      const r = (await c.query('insert into public.stock_movements (stock_item_id, delta, reason, note) values ($1,$2,$3,$4) returning id', [v.itemId, v.delta, v.reason, v.note || null])).rows[0];
      await audit(c, { action: 'stock.move', entityType: 'stock_item', entityId: v.itemId, after: { movement: r.id, delta: v.delta, reason: v.reason } });
      return 'stock_moved';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(PATH);
  flashRedirect(PATH, code);
}
