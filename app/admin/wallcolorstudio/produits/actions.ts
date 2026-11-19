'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/app/admin/wallcolorstudio/_lib/guard';
import { withTransaction } from '@/lib/wcs-db';
import { audit } from '@/app/admin/wallcolorstudio/_lib/audit';
import { errorCode } from '@/app/admin/wallcolorstudio/_lib/errors';
import { flashRedirect } from '@/app/admin/wallcolorstudio/_lib/flash';
import { parseEuroToCents } from '@/app/admin/wallcolorstudio/_lib/format';

const PATH = '/admin/wallcolorstudio/produits';
const uuid = z.string().uuid();
const matId = z.string().regex(/^[a-z][a-z0-9_]*$/).max(40);
const fmtId = z.string().regex(/^[0-9]+x[0-9]+$/).max(12);
const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);

/** Prix : enregistre uniquement les lignes modifiées, avec avant/après dans le journal d'audit. */
export async function saveRulesAction(fd: FormData) {
  requireAdmin();
  const ids = fd.getAll('rule_id').map(String);
  if (ids.length === 0 || ids.length > 500 || !ids.every((i) => uuid.safeParse(i).success)) flashRedirect(PATH, 'invalid');
  const parsed: { id: string; cents: number; prov: boolean; act: boolean }[] = [];
  for (const id of ids) {
    const cents = parseEuroToCents(String(fd.get(`price__${id}`) ?? ''));
    if (cents === null) flashRedirect(PATH, 'invalid');
    parsed.push({ id, cents, prov: fd.has(`prov__${id}`), act: fd.has(`act__${id}`) });
  }
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      let changed = 0;
      for (const r of parsed) {
        const cur = (await c.query('select amount_cents, is_provisional, active from public.price_rules where id = $1 for update', [r.id])).rows[0];
        if (!cur) continue;
        if (cur.amount_cents === r.cents && cur.is_provisional === r.prov && cur.active === r.act) continue;
        await c.query('update public.price_rules set amount_cents = $2, is_provisional = $3, active = $4 where id = $1', [r.id, r.cents, r.prov, r.act]);
        await audit(c, { action: 'price_rule.update', entityType: 'price_rule', entityId: r.id, before: cur, after: { amount_cents: r.cents, is_provisional: r.prov, active: r.act } });
        changed++;
      }
      void changed;
      return 'saved';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(PATH);
  flashRedirect(PATH, code);
}

export async function addRuleAction(fd: FormData) {
  requireAdmin();
  const p = z
    .object({
      kind: z.enum(['base', 'surcharge']),
      material: matId,
      format: fmtId.optional().or(z.literal('')),
      finish: z.string().trim().max(30).optional(),
      hanging: z.string().trim().max(30).optional(),
      price: z.string(),
      note: z.string().trim().max(300).optional(),
    })
    .safeParse(Object.fromEntries(fd.entries()));
  const cents = p.success ? parseEuroToCents(p.data.price) : null;
  if (!p.success || cents === null || (p.data.kind === 'base' && !p.data.format)) flashRedirect(PATH, 'invalid');
  const v = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const r = (
        await c.query(
          `insert into public.price_rules (kind, material_id, format_id, finish, hanging, amount_cents, is_provisional, note)
           values ($1, $2, $3, $4, $5, $6, true, $7) returning id`,
          [v.kind, v.material, v.format || null, v.finish || null, v.hanging || null, cents, v.note || null],
        )
      ).rows[0];
      await audit(c, { action: 'price_rule.create', entityType: 'price_rule', entityId: r.id, after: { ...v, amount_cents: cents } });
      return 'created';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(PATH);
  flashRedirect(PATH + '#prix', code);
}

/** Matières : activer/désactiver, marquer « validé » (fin du statut provisoire). */
export async function saveMaterialsAction(fd: FormData) {
  requireAdmin();
  const ids = fd.getAll('id').map(String);
  if (!ids.length || !ids.every((i) => matId.safeParse(i).success)) flashRedirect(PATH, 'invalid');
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      for (const id of ids) {
        const act = fd.has(`act__${id}`), prov = fd.has(`prov__${id}`);
        const cur = (await c.query('select active, is_provisional from public.materials where id = $1 for update', [id])).rows[0];
        if (!cur || (cur.active === act && cur.is_provisional === prov)) continue;
        await c.query('update public.materials set active = $2, is_provisional = $3 where id = $1', [id, act, prov]);
        await audit(c, { action: 'material.update', entityType: 'material', entityId: id, before: cur, after: { active: act, is_provisional: prov } });
      }
      return 'saved';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(PATH);
  flashRedirect(PATH + '#matieres', code);
}

export async function saveFormatsAction(fd: FormData) {
  requireAdmin();
  const ids = fd.getAll('id').map(String);
  if (!ids.length || !ids.every((i) => fmtId.safeParse(i).success)) flashRedirect(PATH, 'invalid');
  const rows = ids.map((id) => ({ id, act: fd.has(`act__${id}`), prov: fd.has(`prov__${id}`), bleed: Number(String(fd.get(`bleed__${id}`) ?? '').replace(',', '.')) }));
  if (rows.some((r) => !Number.isFinite(r.bleed) || r.bleed < 0 || r.bleed > 20)) flashRedirect(PATH, 'invalid');
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      for (const r of rows) {
        const cur = (await c.query('select active, is_provisional, bleed_mm::float as bleed_mm from public.formats where id = $1 for update', [r.id])).rows[0];
        if (!cur || (cur.active === r.act && cur.is_provisional === r.prov && cur.bleed_mm === r.bleed)) continue;
        await c.query('update public.formats set active = $2, is_provisional = $3, bleed_mm = $4 where id = $1', [r.id, r.act, r.prov, r.bleed]);
        await audit(c, { action: 'format.update', entityType: 'format', entityId: r.id, before: cur, after: { active: r.act, is_provisional: r.prov, bleed_mm: r.bleed } });
      }
      return 'saved';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(PATH);
  flashRedirect(PATH + '#formats', code);
}

export async function createProductAction(fd: FormData) {
  requireAdmin();
  const p = z
    .object({
      slug,
      kind: z.enum(['catalog_artwork', 'blank_config', 'pack', 'gift_card']),
      material: matId.optional().or(z.literal('')),
      name_es: z.string().trim().min(1).max(160),
      name_fr: z.string().trim().min(1).max(160),
      name_en: z.string().trim().min(1).max(160),
    })
    .safeParse(Object.fromEntries(fd.entries()));
  if (!p.success) flashRedirect(PATH, 'invalid');
  const v = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const r = (
        await c.query(
          `insert into public.products (slug, kind, material_id, name_es, name_fr, name_en, active) values ($1, $2, $3, $4, $5, $6, false) returning id`,
          [v.slug, v.kind, v.material || null, v.name_es, v.name_fr, v.name_en],
        )
      ).rows[0];
      await audit(c, { action: 'product.create', entityType: 'product', entityId: r.id, after: v });
      return 'created';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(PATH);
  flashRedirect(PATH + '#produits', code);
}

export async function saveProductsAction(fd: FormData) {
  requireAdmin();
  const ids = fd.getAll('id').map(String);
  if (!ids.length || !ids.every((i) => uuid.safeParse(i).success)) flashRedirect(PATH, 'invalid');
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      for (const id of ids) {
        const act = fd.has(`act__${id}`);
        const cur = (await c.query('select active from public.products where id = $1 for update', [id])).rows[0];
        if (!cur || cur.active === act) continue;
        await c.query('update public.products set active = $2 where id = $1', [id, act]);
        await audit(c, { action: 'product.update', entityType: 'product', entityId: id, before: cur, after: { active: act } });
      }
      return 'saved';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(PATH);
  flashRedirect(PATH + '#produits', code);
}
