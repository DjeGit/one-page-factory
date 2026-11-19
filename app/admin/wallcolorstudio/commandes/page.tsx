import Link from 'next/link';
import type { Metadata } from 'next';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import { dt, eur, likePattern, num } from '@/app/admin/wallcolorstudio/_lib/format';
import { ORDER_STATUSES, STATUS_LABEL, STATUS_TONE, isOrderStatus } from '@/app/admin/wallcolorstudio/_lib/orders';
import { Badge, Card, DbState, Empty, Flash, PageHeader, TableWrap, btnGhost, btnPrimary, inputCls, labelCls, tdCls, thCls } from '@/app/admin/wallcolorstudio/_components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Commandes' };
const PAGE_SIZE = 25;

type SP = { statut?: string; q?: string; page?: string; f?: string };

export default withAdminAuth(async function OrdersPage({ searchParams }: { searchParams: SP }) {
  const statut = searchParams.statut && isOrderStatus(searchParams.statut) ? searchParams.statut : null;
  const q = (searchParams.q ?? '').slice(0, 80).trim();
  const page = Math.max(1, Math.min(10000, Number(searchParams.page) || 1));
  const r = await load(async () => {
    const pat = q ? likePattern(q) : null;
    const [rows, count, perStatus] = await Promise.all([
      query<{ id: string; order_number: string; email: string; status: string; total_cents: number; created_at: Date; panels: string }>(
        `select o.id, o.order_number, o.email, o.status, o.total_cents, o.created_at,
                (select count(*) from public.order_panels p where p.order_id = o.id) as panels
           from public.orders o
          where ($1::text is null or o.status = $1)
            and ($2::text is null or lower(o.order_number) like $2 escape '\\' or lower(o.email) like $2 escape '\\')
          order by o.created_at desc limit ${PAGE_SIZE} offset $3`,
        [statut, pat, (page - 1) * PAGE_SIZE],
      ),
      query<{ n: string }>(
        `select count(*) as n from public.orders o where ($1::text is null or o.status = $1)
            and ($2::text is null or lower(o.order_number) like $2 escape '\\' or lower(o.email) like $2 escape '\\')`,
        [statut, pat],
      ),
      query<{ status: string; n: string }>('select status, count(*) as n from public.orders group by status'),
    ]);
    return { rows, total: num(count[0]?.n), perStatus: Object.fromEntries(perStatus.map((s) => [s.status, num(s.n)])) };
  });

  const href = (extra: Record<string, string | number | null>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string | number | null> = { statut, q: q || null, page: null, ...extra };
    for (const [k, v] of Object.entries(merged)) if (v !== null && v !== '') p.set(k, String(v));
    const s = p.toString();
    return `/admin/wallcolorstudio/commandes${s ? '?' + s : ''}`;
  };

  return (
    <>
      <PageHeader title="Commandes" subtitle="Filtrez par statut ou cherchez par numéro ou e-mail." />
      <Flash code={searchParams.f} />
      {r.state !== 'ok' ? (
        <DbState state={r.state} />
      ) : (
        <div className="space-y-4">
          <nav aria-label="Filtrer par statut" className="flex flex-wrap gap-2">
            <Link href={href({ statut: null })} className={`rounded-full border px-3 py-2 text-sm font-semibold ${!statut ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 hover:bg-gray-100'}`}>
              Toutes
            </Link>
            {ORDER_STATUSES.filter((s) => s !== 'draft').map((s) => (
              <Link key={s} href={href({ statut: s })} aria-current={statut === s ? 'true' : undefined}
                    className={`rounded-full border px-3 py-2 text-sm font-semibold ${statut === s ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 hover:bg-gray-100'}`}>
                {STATUS_LABEL[s]} <span className="opacity-70">({r.data.perStatus[s] ?? 0})</span>
              </Link>
            ))}
          </nav>
          <form method="get" className="flex flex-wrap items-end gap-2">
            {statut ? <input type="hidden" name="statut" value={statut} /> : null}
            <div className="min-w-[14rem] flex-1">
              <label htmlFor="q" className={labelCls}>Recherche</label>
              <input id="q" name="q" defaultValue={q} maxLength={80} placeholder="WCS-2026-000123 ou e-mail" className={inputCls} />
            </div>
            <button className={btnPrimary} type="submit">Chercher</button>
            {q || statut ? <Link href="/admin/wallcolorstudio/commandes" className={btnGhost}>Réinitialiser</Link> : null}
          </form>
          <Card>
            {r.data.rows.length === 0 ? (
              <Empty>Aucune commande ne correspond.</Empty>
            ) : (
              <TableWrap>
                <thead><tr><th className={thCls}>N°</th><th className={thCls}>Client</th><th className={thCls}>Statut</th><th className={thCls}>Panneaux</th><th className={thCls}>Total</th><th className={thCls}>Date</th></tr></thead>
                <tbody className="divide-y divide-gray-200">
                  {r.data.rows.map((o) => (
                    <tr key={o.id}>
                      <td className={tdCls}><Link className="font-semibold text-primary-700 underline" href={`/admin/wallcolorstudio/commandes/${o.id}`}>{o.order_number}</Link></td>
                      <td className={tdCls}>{o.email}</td>
                      <td className={tdCls}>{isOrderStatus(o.status) ? <Badge tone={STATUS_TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge> : o.status}</td>
                      <td className={tdCls}>{num(o.panels)}</td>
                      <td className={tdCls}>{eur(o.total_cents)}</td>
                      <td className={tdCls}>{dt(o.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
            <div className="mt-3 flex items-center justify-between text-sm">
              <span>{r.data.total} commande(s)</span>
              <span className="flex gap-2">
                {page > 1 ? <Link className={btnGhost} href={href({ page: page - 1 })}>Précédent</Link> : null}
                {page * PAGE_SIZE < r.data.total ? <Link className={btnGhost} href={href({ page: page + 1 })}>Suivant</Link> : null}
              </span>
            </div>
          </Card>
        </div>
      )}
    </>
  );
});
