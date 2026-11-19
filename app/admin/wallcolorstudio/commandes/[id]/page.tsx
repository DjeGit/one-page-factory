import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import { dt, eur, num } from '@/app/admin/wallcolorstudio/_lib/format';
import {
  DPI_LABEL, FILE_STATUS_LABEL, FINISH_LABEL, HANGING_LABEL, MATERIAL_LABEL, REFUND_REASON_LABEL, REFUND_STATUS_LABEL,
  STATUS_LABEL, STATUS_TONE, TRANSITIONS, isOrderStatus, type Tone,
} from '@/app/admin/wallcolorstudio/_lib/orders';
import { Badge, Card, DbState, Empty, Flash, PageHeader, TableWrap, btnGhost, btnPrimary, btnSecondary, inputCls, labelCls, tdCls, thCls } from '@/app/admin/wallcolorstudio/_components/ui';
import WallPlan from '@/app/admin/wallcolorstudio/_components/WallPlan';
import { addNoteAction, cancelRefundAction, changeStatusAction, executeRefundAction, markRefundDoneAction, requestRefundAction, shipOrderAction } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Fiche commande' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = Record<string, any>;
const DPI_TONE: Record<string, Tone> = { excellent: 'ok', good: 'ok', medium: 'warn', low: 'bad' };

/** Affiche une adresse JSON en ne lisant que des clés connues, converties en texte (React échappe le reste). */
function Address({ a }: { a: Row | null }) {
  const g = (k: string) => (a && typeof a[k] === 'string' ? (a[k] as string) : '');
  const lines = [g('full_name') || g('name'), g('company'), g('line1'), g('line2'), `${g('postal_code')} ${g('city')}`.trim(), g('region'), g('country_code') || g('country'), g('phone')].filter(Boolean);
  if (lines.length === 0) return <p className="text-sm text-gray-500">Non renseignée.</p>;
  return <address className="text-sm not-italic leading-6">{lines.map((l, i) => <div key={i}>{l}</div>)}</address>;
}

async function loadOrder(id: string) {
  const [order] = await query<Row>('select * from public.orders where id = $1', [id]);
  if (!order) return null;
  const [items, panels, shipments, refunds, payments, notes, history] = await Promise.all([
    query<Row>('select * from public.order_items where order_id = $1 order by created_at', [id]),
    query<Row>('select * from public.order_panels where order_id = $1 order by order_item_id, panel_no', [id]),
    query<Row>('select * from public.shipments where order_id = $1 order by created_at desc', [id]),
    query<Row>('select * from public.refunds where order_id = $1 order by created_at desc', [id]),
    query<Row>('select id, provider, method, status, amount_cents, created_at from public.payments where order_id = $1 order by created_at', [id]),
    query<Row>('select * from public.order_notes where order_id = $1 order by created_at desc', [id]),
    query<Row>('select * from public.order_status_history where order_id = $1 order by created_at desc, id desc', [id]),
  ]);
  return { order, items, panels, shipments, refunds, payments, notes, history };
}

export default withAdminAuth(async function OrderDetail({ params, searchParams }: { params: { id: string }; searchParams: { f?: string } }) {
  if (!UUID.test(params.id)) notFound();
  const r = await load(() => loadOrder(params.id));
  if (r.state === 'ok' && !r.data) notFound();
  return (
    <>
      {r.state !== 'ok' ? (
        <>
          <PageHeader title="Fiche commande" />
          <DbState state={r.state} />
        </>
      ) : (
        <Detail d={r.data!} flash={searchParams.f} />
      )}
    </>
  );
});

function Detail({ d, flash }: { d: NonNullable<Awaited<ReturnType<typeof loadOrder>>>; flash?: string }) {
  const o = d.order;
  const status = isOrderStatus(o.status) ? o.status : null;
  const next = status ? TRANSITIONS[status] : [];
  const refunded = d.refunds.filter((x) => ['requested', 'succeeded', 'recorded_manual'].includes(x.status)).reduce((s, x) => s + num(x.amount_cents), 0);
  const refundable = Math.max(0, num(o.total_cents) - refunded);
  const canShip = o.status === 'in_production' || o.status === 'quality_check';
  const canRefund = !['draft', 'pending_payment'].includes(o.status);
  const plan = d.panels.map((p) => ({ n: num(p.panel_no), w: num(p.w_cm), h: num(p.h_cm), x: p.x_cm === null ? null : num(p.x_cm), y: p.y_cm === null ? null : num(p.y_cm), label: `${num(p.w_cm)}×${num(p.h_cm)}` }));

  return (
    <div className="space-y-6">
      <p><Link href="/admin/wallcolorstudio/commandes" className="text-sm font-semibold text-primary-700 underline">← Toutes les commandes</Link></p>
      <PageHeader
        title={o.order_number}
        subtitle={<>{o.email} · créée le {dt(o.created_at)}{o.paid_at ? ` · payée le ${dt(o.paid_at)}` : ''}</>}
        actions={status ? <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge> : <Badge>{o.status}</Badge>}
      />
      <Flash code={flash} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Articles et panneaux à fabriquer">
            {d.items.length === 0 ? <Empty>Aucun article.</Empty> : (
              <TableWrap>
                <thead><tr><th className={thCls}>Article</th><th className={thCls}>Qté</th><th className={thCls}>Prix unitaire</th><th className={thCls}>Total</th></tr></thead>
                <tbody className="divide-y divide-gray-200">
                  {d.items.map((it) => (
                    <tr key={it.id}><td className={tdCls}>{it.name_snapshot}</td><td className={tdCls}>{it.quantity}</td><td className={tdCls}>{eur(it.unit_price_cents)}</td><td className={tdCls}>{eur(it.line_total_cents)}</td></tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
            <dl className="mt-4 grid max-w-sm grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt>Sous-total</dt><dd className="text-right">{eur(o.subtotal_cents)}</dd>
              <dt>Remise</dt><dd className="text-right">−{eur(o.discount_cents)}</dd>
              <dt>Livraison</dt><dd className="text-right">{eur(o.shipping_cents)}</dd>
              <dt className="font-semibold">Total TTC</dt><dd className="text-right font-semibold">{eur(o.total_cents)}</dd>
              <dt className="text-gray-500">dont TVA/IVA</dt><dd className="text-right text-gray-500">{eur(o.tax_cents)}</dd>
            </dl>
          </Card>

          <Card title="Panneaux, aperçus et fichiers">
            {d.panels.length === 0 ? <Empty>Aucun panneau enregistré.</Empty> : (
              <>
                <div className="mb-4"><WallPlan panels={plan} /></div>
                <TableWrap>
                  <thead>
                    <tr><th className={thCls}>#</th><th className={thCls}>Support</th><th className={thCls}>Format</th><th className={thCls}>Qualité (dpi)</th><th className={thCls}>Fichier</th><th className={thCls}>Aperçu / fichiers</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {d.panels.map((p) => (
                      <tr key={p.id}>
                        <td className={tdCls}>{p.panel_no}</td>
                        <td className={tdCls}>{MATERIAL_LABEL[p.material_id] ?? p.material_id}<br /><span className="text-gray-500">{FINISH_LABEL[p.finish ?? 'default'] ?? p.finish} · {HANGING_LABEL[p.hanging ?? 'default'] ?? p.hanging}</span></td>
                        <td className={tdCls}>{num(p.w_cm)}×{num(p.h_cm)} cm</td>
                        <td className={tdCls}>
                          {p.dpi_status ? <Badge tone={DPI_TONE[p.dpi_status] ?? 'neutral'}>{DPI_LABEL[p.dpi_status] ?? p.dpi_status}{p.dpi_effective ? ` · ${Math.round(num(p.dpi_effective))}` : ''}</Badge> : '—'}
                          {p.dpi_accepted_at ? <p className="mt-1 text-xs text-gray-500">Risque accepté le {dt(p.dpi_accepted_at)}</p> : null}
                        </td>
                        <td className={tdCls}>
                          <Badge tone={p.file_status === 'approved' ? 'ok' : p.file_status === 'needs_fix' || p.file_status === 'render_failed' ? 'bad' : 'neutral'}>{FILE_STATUS_LABEL[p.file_status] ?? p.file_status}</Badge>
                          {p.file_review_message ? <p className="mt-1 text-xs">{p.file_review_message}</p> : null}
                        </td>
                        <td className={tdCls}>
                          {p.preview_asset_id && UUID.test(p.preview_asset_id) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={`/api/admin/wallcolorstudio/assets/${p.preview_asset_id}?inline=1`} alt={`Aperçu du panneau ${p.panel_no}`} className="mb-2 h-20 w-auto rounded border border-gray-300" loading="lazy" />
                          ) : <p className="mb-1 text-xs text-gray-500">Pas d&apos;aperçu enregistré.</p>}
                          <div className="flex flex-col gap-1 text-sm">
                            {p.image_asset_id ? <a className="font-semibold text-primary-700 underline" href={`/api/admin/wallcolorstudio/assets/${p.image_asset_id}`}>Fichier original</a> : null}
                            {p.print_file_asset_id ? <a className="font-semibold text-primary-700 underline" href={`/api/admin/wallcolorstudio/assets/${p.print_file_asset_id}`}>Fichier d&apos;impression</a> : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </TableWrap>
              </>
            )}
          </Card>

          <Card title="Paiement et remboursements">
            {d.payments.length > 0 ? (
              <ul className="mb-3 text-sm">{d.payments.map((p) => <li key={p.id}>{p.provider}{p.method ? ` (${p.method})` : ''} : {eur(p.amount_cents)} · {p.status} · {dt(p.created_at)}</li>)}</ul>
            ) : <p className="mb-3 text-sm text-gray-500">Aucun paiement enregistré.</p>}

            <div role="note" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
              <strong>Remboursement Stripe automatique : pas encore branché dans la boutique.</strong> Le bouton « Exécuter » appelle la boutique,
              mais tant que son appel Stripe n&apos;est pas codé, rien n&apos;est remboursé. Faites alors le remboursement dans le tableau de bord Stripe,
              puis cliquez sur « Marquer comme effectué ».
            </div>

            {d.refunds.length > 0 ? (
              <TableWrap>
                <thead><tr><th className={thCls}>Montant</th><th className={thCls}>Motif</th><th className={thCls}>Statut</th><th className={thCls}>Date</th><th className={thCls}>Actions</th></tr></thead>
                <tbody className="divide-y divide-gray-200">
                  {d.refunds.map((x) => (
                    <tr key={x.id}>
                      <td className={tdCls}>{eur(x.amount_cents)}</td>
                      <td className={tdCls}>{REFUND_REASON_LABEL[x.reason] ?? x.reason}{x.note ? <span className="block text-xs text-gray-500">{x.note}</span> : null}</td>
                      <td className={tdCls}><Badge tone={x.status === 'requested' ? 'warn' : x.status === 'cancelled' || x.status === 'failed' ? 'neutral' : 'ok'}>{REFUND_STATUS_LABEL[x.status] ?? x.status}</Badge></td>
                      <td className={tdCls}>{dt(x.created_at)}</td>
                      <td className={tdCls}>
                        {x.status === 'requested' ? (
                          <div className="flex flex-col gap-2">
                            <form action={executeRefundAction}>
                              <input type="hidden" name="refundId" value={x.id} /><input type="hidden" name="orderId" value={o.id} />
                              <button className={btnPrimary} type="submit">Exécuter (via la boutique)</button>
                            </form>
                            <form action={markRefundDoneAction} className="flex flex-wrap items-end gap-2">
                              <input type="hidden" name="refundId" value={x.id} /><input type="hidden" name="orderId" value={o.id} />
                              <div><label className="sr-only" htmlFor={`ref-${x.id}`}>Référence Stripe (re_…)</label>
                                <input id={`ref-${x.id}`} name="providerRef" placeholder="re_… (facultatif)" maxLength={100} className={`${inputCls} w-40`} /></div>
                              <button className={btnSecondary} type="submit">Marquer comme effectué</button>
                            </form>
                            <form action={cancelRefundAction}>
                              <input type="hidden" name="refundId" value={x.id} /><input type="hidden" name="orderId" value={o.id} />
                              <button className={btnGhost} type="submit">Annuler la demande</button>
                            </form>
                          </div>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            ) : null}

            {canRefund ? (
              <form action={requestRefundAction} className="mt-4 grid gap-3 sm:grid-cols-4">
                <input type="hidden" name="orderId" value={o.id} />
                <div><label className={labelCls} htmlFor="amount">Montant (€)</label>
                  <input id="amount" name="amount" required inputMode="decimal" placeholder="34,90" className={inputCls} />
                  <p className="mt-1 text-xs text-gray-500">Reste remboursable : {eur(refundable)}</p></div>
                <div><label className={labelCls} htmlFor="reason">Motif</label>
                  <select id="reason" name="reason" className={inputCls} defaultValue="customer_request">
                    {Object.entries(REFUND_REASON_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select></div>
                <div className="sm:col-span-2"><label className={labelCls} htmlFor="rnote">Note</label>
                  <input id="rnote" name="note" maxLength={1000} className={inputCls} /></div>
                <div className="sm:col-span-4"><button className={btnPrimary} type="submit" disabled={refundable <= 0}>Enregistrer la demande de remboursement</button></div>
              </form>
            ) : null}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Changer le statut">
            {next.length === 0 ? <p className="text-sm text-gray-500">Aucun changement possible depuis ce statut.</p> : (
              <form action={changeStatusAction} className="space-y-3">
                <input type="hidden" name="orderId" value={o.id} />
                <div><label className={labelCls} htmlFor="to">Nouveau statut</label>
                  <select id="to" name="to" className={inputCls}>{next.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></div>
                <button className={btnPrimary} type="submit">Changer le statut</button>
                <p className="text-xs text-gray-500">Le statut « Payée » vient uniquement du paiement ; « Remboursée » est posé quand les remboursements couvrent le total. Aucun e-mail n&apos;est envoyé (non branché).</p>
              </form>
            )}
          </Card>

          <Card title="Expédition">
            {d.shipments.map((s) => (
              <p key={s.id} className="mb-2 text-sm">
                <strong>{s.carrier}</strong>{s.service ? ` (${s.service})` : ''} · suivi : {s.tracking_number ?? '—'}
                {s.tracking_url && /^https:\/\//.test(s.tracking_url) ? <> · <a className="font-semibold text-primary-700 underline" href={s.tracking_url} rel="noopener noreferrer" target="_blank">lien de suivi</a></> : null}
                <span className="block text-xs text-gray-500">{dt(s.shipped_at)}</span>
              </p>
            ))}
            {canShip ? (
              <form action={shipOrderAction} className="space-y-3">
                <input type="hidden" name="orderId" value={o.id} />
                <div><label className={labelCls} htmlFor="carrier">Transporteur</label>
                  <input id="carrier" name="carrier" required maxLength={60} list="carriers" placeholder="Correos, SEUR, MRW, GLS…" className={inputCls} />
                  <datalist id="carriers"><option value="Correos" /><option value="SEUR" /><option value="MRW" /><option value="GLS" /><option value="Colissimo" /><option value="Mondial Relay" /></datalist></div>
                <div><label className={labelCls} htmlFor="trackingNumber">N° de suivi</label>
                  <input id="trackingNumber" name="trackingNumber" maxLength={80} className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="trackingUrl">Lien de suivi (https)</label>
                  <input id="trackingUrl" name="trackingUrl" type="url" maxLength={300} className={inputCls} /></div>
                <button className={btnPrimary} type="submit">Enregistrer l&apos;expédition</button>
                <p className="text-xs text-gray-500">Passe la commande en « Expédiée ». Aucun e-mail de suivi n&apos;est envoyé (non branché).</p>
              </form>
            ) : d.shipments.length === 0 ? <p className="text-sm text-gray-500">Disponible quand la commande est en production ou en contrôle qualité.</p> : null}
          </Card>

          <Card title="Client et livraison">
            <h3 className="mb-1 text-sm font-semibold">Livraison</h3><Address a={o.shipping_address} />
            <h3 className="mb-1 mt-3 text-sm font-semibold">Facturation</h3><Address a={o.billing_address} />
            {o.buyer_tax_id ? <p className="mt-2 text-sm">N° fiscal : {o.buyer_tax_id}</p> : null}
            {o.customer_note ? <p className="mt-2 rounded bg-gray-100 p-2 text-sm"><strong>Note du client :</strong> {o.customer_note}</p> : null}
            <h3 className="mb-1 mt-3 text-sm font-semibold">Consentements</h3>
            <ul className="text-xs text-gray-500">
              <li>CGV {o.terms_version ? `(${o.terms_version})` : ''} : {dt(o.terms_accepted_at)}</li>
              <li>Produit personnalisé, pas de rétractation : {dt(o.personalized_notice_accepted_at)}</li>
              <li>Droits sur les images : {dt(o.image_rights_accepted_at)}</li>
            </ul>
          </Card>

          <Card title="Notes internes">
            <form action={addNoteAction} className="mb-3 space-y-2">
              <input type="hidden" name="orderId" value={o.id} />
              <label className="sr-only" htmlFor="body">Nouvelle note</label>
              <textarea id="body" name="body" required maxLength={2000} rows={3} className={inputCls} placeholder="Visible uniquement par l'équipe." />
              <button className={btnSecondary} type="submit">Ajouter la note</button>
            </form>
            {d.notes.length === 0 ? <p className="text-sm text-gray-500">Aucune note.</p> : (
              <ul className="space-y-2 text-sm">{d.notes.map((n) => <li key={n.id} className="rounded bg-gray-50 p-2"><span className="block whitespace-pre-wrap">{n.body}</span><span className="text-xs text-gray-500">{dt(n.created_at)}</span></li>)}</ul>
            )}
          </Card>

          <Card title="Historique des statuts">
            {d.history.length === 0 ? <p className="text-sm text-gray-500">Aucun historique.</p> : (
              <ul className="space-y-1 text-sm">
                {d.history.map((h) => (
                  <li key={h.id}>{dt(h.created_at)} · {h.from_status && isOrderStatus(h.from_status) ? STATUS_LABEL[h.from_status] : '∅'} → {isOrderStatus(h.to_status) ? STATUS_LABEL[h.to_status] : h.to_status}{h.actor ? ` (${h.actor})` : ''}</li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
