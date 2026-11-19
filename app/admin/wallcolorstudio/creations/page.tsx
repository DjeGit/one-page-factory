import Link from 'next/link';
import type { Metadata } from 'next';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import { dt, likePattern } from '@/app/admin/wallcolorstudio/_lib/format';
import { Badge, Card, DbState, Empty, Flash, PageHeader, TableWrap, btnGhost, btnPrimary, inputCls, labelCls, tdCls, thCls } from '@/app/admin/wallcolorstudio/_components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Catalogue de créations' };
const RIGHTS: Record<string, string> = { pending: 'À vérifier', own: 'Création propre', licensed: 'Sous licence', public_domain: 'Domaine public' };

export default withAdminAuth(async function CreationsPage({ searchParams }: { searchParams: { q?: string; f?: string } }) {
  const q = (searchParams.q ?? '').slice(0, 80).trim();
  const r = await load(() =>
    query<Record<string, any>>(
      `select a.id, a.slug, a.title_fr, a.active, a.sample, a.rights_status, a.updated_at, ar.name as artist
         from public.artworks a left join public.artists ar on ar.id = a.artist_id
        where ($1::text is null or lower(a.title_fr) like $1 escape '\\' or lower(a.slug) like $1 escape '\\')
        order by a.updated_at desc limit 200`,
      [q ? likePattern(q) : null],
    ),
  );
  return (
    <>
      <PageHeader title="Catalogue de créations" subtitle="Une œuvre n'est visible du public qu'une fois publiée et ses droits confirmés. Les œuvres d'exemple sont marquées comme telles."
        actions={<><Link href="/admin/wallcolorstudio/creations/references" className={btnGhost}>Artistes et collections</Link><Link href="/admin/wallcolorstudio/creations/nouvelle" className={btnPrimary}>Nouvelle œuvre</Link></>} />
      <Flash code={searchParams.f} />
      {r.state !== 'ok' ? <DbState state={r.state} /> : (
        <div className="space-y-4">
          <form method="get" className="flex flex-wrap items-end gap-2">
            <div className="min-w-[14rem] flex-1"><label htmlFor="q" className={labelCls}>Recherche</label><input id="q" name="q" defaultValue={q} maxLength={80} className={inputCls} /></div>
            <button className={btnPrimary} type="submit">Chercher</button>
          </form>
          <Card>
            {r.data.length === 0 ? <Empty>Aucune œuvre pour le moment.</Empty> : (
              <TableWrap>
                <thead><tr><th className={thCls}>Titre</th><th className={thCls}>Artiste</th><th className={thCls}>Droits</th><th className={thCls}>Statut</th><th className={thCls}>Modifiée</th></tr></thead>
                <tbody className="divide-y divide-gray-200">
                  {r.data.map((a) => (
                    <tr key={a.id}>
                      <td className={tdCls}><Link className="font-semibold text-primary-700 underline" href={`/admin/wallcolorstudio/creations/${a.id}`}>{a.title_fr}</Link><span className="block text-xs text-gray-500">{a.slug}</span></td>
                      <td className={tdCls}>{a.artist ?? '—'}</td>
                      <td className={tdCls}><Badge tone={a.rights_status === 'pending' ? 'warn' : 'ok'}>{RIGHTS[a.rights_status] ?? a.rights_status}</Badge></td>
                      <td className={tdCls}>{a.active ? <Badge tone="ok">Publiée</Badge> : <Badge>Brouillon</Badge>} {a.sample ? <Badge tone="warn">exemple</Badge> : null}</td>
                      <td className={tdCls}>{dt(a.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </Card>
        </div>
      )}
    </>
  );
});
