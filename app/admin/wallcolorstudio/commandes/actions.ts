'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/app/admin/wallcolorstudio/_lib/guard';
import { withTransaction } from '@/lib/wcs-db';
import { WcsShopError, callShop } from '@/lib/wcs-shop';
import { audit, setActor } from '@/app/admin/wallcolorstudio/_lib/audit';
import { errorCode } from '@/app/admin/wallcolorstudio/_lib/errors';
import { flashRedirect } from '@/app/admin/wallcolorstudio/_lib/flash';
import { parseEuroToCents } from '@/app/admin/wallcolorstudio/_lib/format';
import { ORDER_STATUSES, TRANSITIONS, isOrderStatus } from '@/app/admin/wallcolorstudio/_lib/orders';

const uuid = z.string().uuid();
const text = (max: number) => z.string().trim().max(max);
const euro = z.string().transform((s, ctx) => {
  const c = parseEuroToCents(s);
  if (c === null || c <= 0) { ctx.addIssue({ code: 'custom', message: 'montant invalide' }); return z.NEVER; }
  return c;
});

function raw(fd: FormData): Record<string, FormDataEntryValue> {
  return Object.fromEntries(fd.entries());
}
const back = (id: string) => `/admin/wallcolorstudio/commandes/${id}`;

/** Changement de statut. « paid » (webhook) et « refunded » (remboursement exécuté) ne se choisissent pas ici. */
export async function changeStatusAction(fd: FormData) {
  requireAdmin();
  const p = z.object({ orderId: uuid, to: z.enum(ORDER_STATUSES) }).safeParse(raw(fd));
  if (!p.success) flashRedirect('/admin/wallcolorstudio/commandes', 'invalid');
  const { orderId, to } = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      await setActor(c);
      const cur = (await c.query('select status from public.orders where id = $1 for update', [orderId])).rows[0];
      if (!cur) return 'not_found';
      const from: string = cur.status;
      if (!isOrderStatus(from) || !TRANSITIONS[from].includes(to)) return 'forbidden';
      await c.query(
        `update public.orders set status = $2,
           shipped_at   = case when $2 = 'shipped'   then coalesce(shipped_at, now()) else shipped_at end,
           delivered_at = case when $2 = 'delivered' then coalesce(delivered_at, now()) else delivered_at end,
           cancelled_at = case when $2 = 'cancelled' then now() else cancelled_at end
         where id = $1`,
        [orderId, to],
      );
      await audit(c, { action: 'order.status', entityType: 'order', entityId: orderId, before: { status: cur.status }, after: { status: to } });
      return 'status';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(back(orderId));
  flashRedirect(back(orderId), code);
}

export async function addNoteAction(fd: FormData) {
  requireAdmin();
  const p = z.object({ orderId: uuid, body: text(2000).min(1) }).safeParse(raw(fd));
  if (!p.success) flashRedirect('/admin/wallcolorstudio/commandes', 'invalid');
  const { orderId, body } = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const ok = (await c.query('select 1 from public.orders where id = $1', [orderId])).rowCount;
      if (!ok) return 'not_found';
      await c.query('insert into public.order_notes (order_id, body) values ($1, $2)', [orderId, body]);
      await audit(c, { action: 'order.note', entityType: 'order', entityId: orderId, after: { length: body.length } });
      return 'note';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(back(orderId));
  flashRedirect(back(orderId), code);
}

/** Expédition : crée l'envoi avec son numéro de suivi et passe la commande en « Expédiée ». N'envoie AUCUN e-mail (non branché). */
export async function shipOrderAction(fd: FormData) {
  requireAdmin();
  const p = z
    .object({
      orderId: uuid,
      carrier: text(60).min(1),
      service: text(60).optional(),
      trackingNumber: text(80).regex(/^[A-Za-z0-9][A-Za-z0-9 _\-./]*$/).optional().or(z.literal('')),
      trackingUrl: text(300).optional().or(z.literal('')),
    })
    .refine((v) => !v.trackingUrl || /^https:\/\/[^\s]+$/.test(v.trackingUrl), { path: ['trackingUrl'] })
    .safeParse(raw(fd));
  if (!p.success) flashRedirect('/admin/wallcolorstudio/commandes', 'invalid');
  const v = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      await setActor(c);
      const cur = (await c.query('select status from public.orders where id = $1 for update', [v.orderId])).rows[0];
      if (!cur) return 'not_found';
      if (!['in_production', 'quality_check'].includes(cur.status)) return 'forbidden';
      await c.query(
        `insert into public.shipments (order_id, carrier, service, tracking_number, tracking_url, status, shipped_at)
         values ($1, $2, $3, $4, $5, 'shipped', now())`,
        [v.orderId, v.carrier, v.service || null, v.trackingNumber || null, v.trackingUrl || null],
      );
      await c.query(`update public.orders set status = 'shipped', shipped_at = coalesce(shipped_at, now()) where id = $1`, [v.orderId]);
      await audit(c, { action: 'order.ship', entityType: 'order', entityId: v.orderId, before: { status: cur.status }, after: { status: 'shipped', carrier: v.carrier, tracking: v.trackingNumber || null } });
      return 'shipped';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(back(v.orderId));
  flashRedirect(back(v.orderId), code);
}

/**
 * Demande de remboursement : enregistre la demande (statut « requested »). RIEN n'est remboursé chez Stripe.
 * TODO(stripe) : brancher ici l'appel stripe.refunds.create({ payment_intent, amount }) avec une clé d'idempotence = refunds.id,
 * puis passer la ligne en « succeeded » (ou « failed »). Tant que ce n'est pas fait, l'interface le dit clairement
 * et propose « Marquer comme effectué » après un remboursement fait à la main dans le tableau de bord Stripe.
 */
export async function requestRefundAction(fd: FormData) {
  requireAdmin();
  const p = z
    .object({
      orderId: uuid,
      amount: euro,
      reason: z.enum(['customer_request', 'defect', 'transport_damage', 'file_refused', 'duplicate', 'other']),
      note: text(1000).optional(),
    })
    .safeParse(raw(fd));
  if (!p.success) flashRedirect('/admin/wallcolorstudio/commandes', 'invalid');
  const v = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const o = (await c.query('select status, total_cents from public.orders where id = $1 for update', [v.orderId])).rows[0];
      if (!o) return 'not_found';
      if (['draft', 'pending_payment'].includes(o.status)) return 'forbidden';
      const used = (
        await c.query(
          `select coalesce(sum(amount_cents), 0)::int as n from public.refunds where order_id = $1 and status in ('requested','succeeded','recorded_manual')`,
          [v.orderId],
        )
      ).rows[0].n as number;
      if (v.amount > o.total_cents - used) return 'refund_too_high';
      const pay = (await c.query(`select id from public.payments where order_id = $1 and status in ('succeeded','partially_refunded') order by created_at desc limit 1`, [v.orderId])).rows[0];
      const r = (
        await c.query(
          `insert into public.refunds (order_id, payment_id, amount_cents, reason, note, status) values ($1, $2, $3, $4, $5, 'requested') returning id`,
          [v.orderId, pay?.id ?? null, v.amount, v.reason, v.note || null],
        )
      ).rows[0];
      await audit(c, { action: 'refund.request', entityType: 'refund', entityId: r.id, after: { orderId: v.orderId, amount_cents: v.amount, reason: v.reason } });
      return 'refund_requested';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(back(v.orderId));
  flashRedirect(back(v.orderId), code);
}

/** Marque un remboursement comme exécuté À LA MAIN (déjà fait dans le tableau de bord Stripe). Ne contacte pas Stripe. */
export async function markRefundDoneAction(fd: FormData) {
  requireAdmin();
  const p = z.object({ refundId: uuid, orderId: uuid, providerRef: text(100).regex(/^[A-Za-z0-9_\-]*$/).optional() }).safeParse(raw(fd));
  if (!p.success) flashRedirect('/admin/wallcolorstudio/commandes', 'invalid');
  const v = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      await setActor(c);
      const o = (await c.query('select status, total_cents from public.orders where id = $1 for update', [v.orderId])).rows[0];
      if (!o) return 'not_found';
      const r = (
        await c.query(
          `update public.refunds set status = 'recorded_manual', processed_at = now(), provider_refund_id = $3
            where id = $1 and order_id = $2 and status = 'requested' returning id, payment_id`,
          [v.refundId, v.orderId, v.providerRef || null],
        )
      ).rows[0];
      if (!r) return 'forbidden';
      const done = (
        await c.query(`select coalesce(sum(amount_cents), 0)::int as n from public.refunds where order_id = $1 and status in ('succeeded','recorded_manual')`, [v.orderId])
      ).rows[0].n as number;
      const full = done >= o.total_cents;
      if (full && o.status !== 'refunded') await c.query(`update public.orders set status = 'refunded' where id = $1`, [v.orderId]);
      if (r.payment_id) await c.query(`update public.payments set status = $2 where id = $1`, [r.payment_id, full ? 'refunded' : 'partially_refunded']);
      await audit(c, { action: 'refund.done_manual', entityType: 'refund', entityId: v.refundId, after: { orderId: v.orderId, provider_ref: v.providerRef || null, order_fully_refunded: full } });
      return 'refund_done';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(back(v.orderId));
  flashRedirect(back(v.orderId), code);
}

export async function cancelRefundAction(fd: FormData) {
  requireAdmin();
  const p = z.object({ refundId: uuid, orderId: uuid }).safeParse(raw(fd));
  if (!p.success) flashRedirect('/admin/wallcolorstudio/commandes', 'invalid');
  const v = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const r = (await c.query(`update public.refunds set status = 'cancelled' where id = $1 and order_id = $2 and status = 'requested' returning id`, [v.refundId, v.orderId])).rows[0];
      if (!r) return 'forbidden';
      await audit(c, { action: 'refund.cancel', entityType: 'refund', entityId: v.refundId });
      return 'refund_cancelled';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(back(v.orderId));
  flashRedirect(back(v.orderId), code);
}

/**
 * Exécute un remboursement déjà demandé : le module n'a pas la clé Stripe, il appelle la route interne de la boutique
 * (POST /api/internal/refund, secret partagé WCS_INTERNAL_API_KEY / INTERNAL_API_KEY).
 * ⚠ ÉTAT : la route de la boutique authentifie et valide mais répond 501 tant que l'appel Stripe réel n'est pas codé ;
 *   dans ce cas RIEN n'est remboursé, la demande reste « Demandé » et l'écran le dit clairement.
 *   Le module ne passe JAMAIS une ligne en « exécuté » de lui-même : seule la boutique (confirmation Stripe) ou
 *   « Marquer comme effectué » (saisie manuelle) le fait.
 */
export async function executeRefundAction(fd: FormData) {
  requireAdmin();
  const p = z.object({ refundId: uuid, orderId: uuid }).safeParse(raw(fd));
  if (!p.success) flashRedirect('/admin/wallcolorstudio/commandes', 'invalid');
  const v = p.data;
  let code: string;
  try {
    await callShop('/api/internal/refund', { method: 'POST', body: { refundId: v.refundId } });
    await withTransaction((c) => audit(c, { action: 'refund.execute', entityType: 'refund', entityId: v.refundId, after: { orderId: v.orderId, via: 'shop-internal-api' } }));
    code = 'refund_done';
  } catch (e) {
    if (e instanceof WcsShopError) {
      code = e.kind === 'not_configured' ? 'refund_not_configured'
        : e.kind === 'unreachable' ? 'refund_shop_unreachable'
        : e.status === 501 ? 'refund_stripe_not_wired'
        : 'refund_rejected';
    } else {
      code = errorCode(e);
    }
  }
  revalidatePath(back(v.orderId));
  flashRedirect(back(v.orderId), code);
}
