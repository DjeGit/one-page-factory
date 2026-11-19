import Link from 'next/link';
import type { Metadata } from 'next';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import { dateOnly, eur, likePattern, num } from '@/app/admin/wallcolorstudio/_lib/format';
import { Badge, Card, DbState, Empty, PageHeader, TableWrap, btnPrimary, inputCls, labelCls, tdCls, thCls } from '@/app/admin/wallcolorstudio/_components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Clients' };

export default withAdminAuth(async function ClientsPage({ searchParams }: { searchParams: { q?: string } }) {
  const q = (searchParams.q ?? '').slice(0, 80).trim();
  const r = await load(() =>
    query<Record<string, any>>(
      `with buyers as (
         select lower(email) as e, count(*) filter (where status not in ('draft','pending_payment','cancelled')) as n,
                coalesce(sum(total_cents) filter (where status not in ('draft','pending_payment','cancelled','refunded')), 0) as spent,
                max(created_at) as last_order
           from public.orders group by 1),
       accounts as (select lower(email) as e, full_name, created_at from public.profiles where email is not null and deleted_at is null)
       select coalesce(a.e, b.e) as email, a.full_name, a.created_at as account_created, (a.e is not null) as has_account,
              coalesce(b.n, 0) as orders, coalesce(b.spent, 0) as spent, b.last_order
         from accounts a full join buyers b on a.e = b.e
        where $1::text is null or coalesce(a.e, b.e) like $1 escape '\\' or lower(coalesce(a.full_name, '')) like $1 escape '\\'
        order by b.last_order desc nulls last, a.created_at desc nulls last limit 100`,
      [q ? likePattern(q) : null],
    ),
  );
  return (
    <>
      <PageHeader title="Clients" subtitle="Clients ayant un compte ou une commande (invités inclus). Les 100 plus récents." />
      {r.state !== 'ok' ? <DbState state={r.state} /> : (
        <div className="space-y-4">
          <form method="get" className="flex flex-wrap items-end gap-2">
            <div className="min-w-[14rem] flex-1"><label htmlFor="q" className={labelCls}>Recherche (e-mail ou nom)</label><input id="q" name="q" defaultValue={q} maxLength={80} className={inputCls} /></div>
            <button className={btnPrimary} type="submit">Chercher</button>
          </form>
          <Card>
            {r.data.length === 0 ? <Empty>Aucun client.</Empty> : (
              <TableWrap>
                <thead><tr><th className={thCls}>E-mail</th><th className={thCls}>Nom</th><th className={thCls}>Compte</th><th className={thCls}>Commandes</th><th className={thCls}>Dépensé (TTC)</th><th className={thCls}>Dernière commande</th></tr></thead>
                <tbody className="divide-y divide-gray-200">
                  {r.data.map((c) => (
                    <tr key={c.email}>
                      <td className={tdCls}><Link className="font-semibold text-primary-700 underline" href={`/admin/wallcolorstudio/commandes?q=${encodeURIComponent(c.email)}`}>{c.email}</Link></td>
                      <td className={tdCls}>{c.full_name ?? '—'}</td>
                      <td className={tdCls}>{c.has_account ? <Badge tone="ok">Oui</Badge> : <Badge>Invité</Badge>}</td>
                      <td className={tdCls}>{num(c.orders)}</td>
                      <td className={tdCls}>{eur(c.spent)}</td>
                      <td className={tdCls}>{dateOnly(c.last_order)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </Card>
          <p className="text-xs text-gray-500">Export et suppression de données (RGPD) : pas encore outillés dans l&apos;interface ; à traiter par requête sur demande, en conservant les factures le temps légal.</p>
        </div>
      )}
    </>
  );
});
