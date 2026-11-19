import Link from 'next/link';
import type { Metadata } from 'next';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import { dt, eur, num } from '@/app/admin/wallcolorstudio/_lib/format';
import { REVENUE_STATUSES, STATUS_LABEL, STATUS_TONE, isOrderStatus } from '@/app/admin/wallcolorstudio/_lib/orders';
import { Badge, Card, DbState, Empty, PageHeader, Stat, TableWrap, tdCls, thCls } from '@/app/admin/wallcolorstudio/_components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Tableau de bord' };

async function loadDashboard() {
  const [kpi, refunds, alerts, recent] = await Promise.all([
    query<{ orders_30: string; revenue_30: string; to_validate: string; in_production: string; to_ship: string; on_hold: string }>(
      `select
         count(*) filter (where status = any($1) and coalesce(paid_at, created_at) >= now() - interval '30 days') as orders_30,
         coalesce(sum(total_cents) filter (where status = any($1) and coalesce(paid_at, created_at) >= now() - interval '30 days'), 0) as revenue_30,
         count(*) filter (where status in ('paid','file_check')) as to_validate,
         count(*) filter (where status = 'in_production') as in_production,
         count(*) filter (where status = 'quality_check') as to_ship,
         count(*) filter (where status = 'on_hold') as on_hold
       from public.orders`,
      [REVENUE_STATUSES],
    ),
    query<{ refunded_30: string }>(
      `select coalesce(sum(amount_cents), 0) as refunded_30 from public.refunds
        where status in ('succeeded','recorded_manual') and coalesce(processed_at, created_at) >= now() - interval '30 days'`,
    ),
    query<{ key: string; n: string }>(
      `select 'late_review' as key, count(*) as n from public.orders where status in ('paid','file_check') and file_check_due_at < now()
       union all select 'bad_files', count(*) from public.order_panels p join public.orders o on o.id = p.order_id
          where p.file_status in ('needs_fix','render_failed') and o.status not in ('cancelled','refunded','delivered')
       union all select 'refunds_open', count(*) from public.refunds where status = 'requested'
       union all select 'low_stock', count(*) from public.stock_items where active and (quantity_on_hand < 0 or (reorder_threshold > 0 and quantity_on_hand <= reorder_threshold))
       union all select 'reviews_pending', count(*) from public.reviews where status = 'pending'
       union all select 'provisional_prices', count(*) from public.price_rules where active and is_provisional
       union all select 'webhook_errors', count(*) from public.webhook_events where error is not null and received_at >= now() - interval '7 days'
       union all select 'email_failed', count(*) from public.email_events where status = 'failed' and created_at >= now() - interval '7 days'`,
    ),
    query<{ id: string; order_number: string; email: string; status: string; total_cents: number; created_at: Date }>(
      `select id, order_number, email, status, total_cents, created_at from public.orders
        where status <> 'draft' order by created_at desc limit 8`,
    ),
  ]);
  const a: Record<string, number> = {};
  for (const r of alerts) a[r.key] = num(r.n);
  return { kpi: kpi[0], refunded30: num(refunds[0]?.refunded_30), alerts: a, recent };
}

export default withAdminAuth(async function Dashboard() {
  const r = await load(loadDashboard);
  return (
    <>
      <PageHeader title="Tableau de bord" subtitle="Vue d'ensemble de l'activité. Chiffres TTC, fuseau Europe/Madrid." />
      {r.state !== 'ok' ? (
        <DbState state={r.state} />
      ) : (
        <Content d={r.data} />
      )}
    </>
  );
});

function Content({ d }: { d: Awaited<ReturnType<typeof loadDashboard>> }) {
  const k = d.kpi;
  const gross = num(k.revenue_30);
  const net = gross - d.refunded30;
  const orders30 = num(k.orders_30);
  const items: { tone: 'bad' | 'warn'; text: string; href: string }[] = [];
  const a = d.alerts;
  if (a.late_review) items.push({ tone: 'bad', text: `${a.late_review} commande(s) dont le délai de revue du fichier est dépassé`, href: '/admin/wallcolorstudio/commandes?statut=file_check' });
  if (a.bad_files) items.push({ tone: 'bad', text: `${a.bad_files} panneau(x) avec fichier à corriger ou génération en échec`, href: '/admin/wallcolorstudio/production' });
  if (a.refunds_open) items.push({ tone: 'warn', text: `${a.refunds_open} remboursement(s) demandé(s) mais pas encore exécuté(s) chez Stripe`, href: '/admin/wallcolorstudio/commandes' });
  if (a.low_stock) items.push({ tone: 'warn', text: `${a.low_stock} article(s) de stock sous le seuil d'alerte`, href: '/admin/wallcolorstudio/stock' });
  if (a.webhook_errors) items.push({ tone: 'bad', text: `${a.webhook_errors} webhook(s) de paiement en erreur sur 7 jours`, href: '/admin/wallcolorstudio/journal' });
  if (a.email_failed) items.push({ tone: 'warn', text: `${a.email_failed} e-mail(s) en échec sur 7 jours`, href: '/admin/wallcolorstudio/reglages' });
  if (a.provisional_prices) items.push({ tone: 'warn', text: `${a.provisional_prices} règle(s) de prix encore PROVISOIRE(S) : à valider avant l'ouverture`, href: '/admin/wallcolorstudio/produits#prix' });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="CA net 30 jours" value={eur(net)} hint={`Brut ${eur(gross)} − remboursements exécutés ${eur(d.refunded30)}`} />
        <Stat label="Commandes 30 jours" value={orders30} hint={orders30 ? `Panier moyen ${eur(Math.round(gross / orders30))}` : 'Aucune commande payée'} />
        <Stat label="À valider" value={num(k.to_validate)} hint="Payées, fichier à vérifier" tone={num(k.to_validate) ? 'warn' : 'neutral'} href="/admin/wallcolorstudio/commandes?statut=file_check" />
        <Stat label="En production" value={num(k.in_production)} href="/admin/wallcolorstudio/production" />
        <Stat label="À expédier" value={num(k.to_ship)} hint="Contrôle qualité fait" tone={num(k.to_ship) ? 'warn' : 'neutral'} href="/admin/wallcolorstudio/commandes?statut=quality_check" />
        <Stat label="En attente du client" value={num(k.on_hold)} hint="Fichier à corriger" href="/admin/wallcolorstudio/commandes?statut=on_hold" />
      </div>

      <Card title="Alertes">
        {items.length === 0 ? (
          <Empty>Aucune alerte.</Empty>
        ) : (
          <ul className="divide-y divide-gray-200">
            {items.map((i) => (
              <li key={i.text} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="flex items-center gap-2"><Badge tone={i.tone}>{i.tone === 'bad' ? 'Urgent' : 'À voir'}</Badge>{i.text}</span>
                <Link href={i.href} className="shrink-0 font-semibold text-primary-700 underline">Ouvrir</Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Dernières commandes">
        {d.recent.length === 0 ? (
          <Empty>Aucune commande pour le moment.</Empty>
        ) : (
          <TableWrap>
            <thead><tr><th className={thCls}>N°</th><th className={thCls}>Client</th><th className={thCls}>Statut</th><th className={thCls}>Total</th><th className={thCls}>Date</th></tr></thead>
            <tbody className="divide-y divide-gray-200">
              {d.recent.map((o) => (
                <tr key={o.id}>
                  <td className={tdCls}><Link className="font-semibold text-primary-700 underline" href={`/admin/wallcolorstudio/commandes/${o.id}`}>{o.order_number}</Link></td>
                  <td className={tdCls}>{o.email}</td>
                  <td className={tdCls}>{isOrderStatus(o.status) ? <Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge> : o.status}</td>
                  <td className={tdCls}>{eur(o.total_cents)}</td>
                  <td className={tdCls}>{dt(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Card>
    </div>
  );
}
