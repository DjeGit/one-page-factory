import type { Metadata } from 'next';
import Link from 'next/link';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import { Badge, Card, DbState, Empty, Flash, PageHeader, TableWrap, btnPrimary, btnSecondary, inputCls, labelCls, tdCls, thCls } from '@/app/admin/wallcolorstudio/_components/ui';
import { createArtistAction, createCollectionAction, toggleReferencesAction } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Artistes et collections' };

export default withAdminAuth(async function References({ searchParams }: { searchParams: { f?: string } }) {
  const r = await load(async () => ({
    artists: await query<Record<string, any>>('select id, slug, name, active, sample from public.artists order by name'),
    collections: await query<Record<string, any>>('select id, slug, name_fr, active, sample from public.collections order by sort_order, name_fr'),
  }));
  const chk = (id: string, on: boolean) => <label className="inline-flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" name={`act__${id}`} defaultChecked={on} className="h-5 w-5 accent-primary-600" />Actif</label>;
  return (
    <>
      <p className="mb-2"><Link href="/admin/wallcolorstudio/creations" className="text-sm font-semibold text-primary-700 underline">← Catalogue</Link></p>
      <PageHeader title="Artistes et collections" subtitle="Les conditions financières d'un artiste (redevance, e-mail) ne sont jamais visibles du public." />
      <Flash code={searchParams.f} />
      {r.state !== 'ok' ? <DbState state={r.state} /> : (
        <div className="space-y-6">
          <Card title="Artistes">
            {r.data.artists.length === 0 ? <Empty>Aucun artiste.</Empty> : (
              <form action={toggleReferencesAction}>
                <input type="hidden" name="table" value="artists" />
                <TableWrap><thead><tr><th className={thCls}>Nom</th><th className={thCls}>Visible</th></tr></thead>
                  <tbody className="divide-y divide-gray-200">{r.data.artists.map((a) => (
                    <tr key={a.id}><td className={tdCls}><input type="hidden" name="id" value={a.id} />{a.name} {a.sample ? <Badge tone="warn">exemple</Badge> : null}<span className="block text-xs text-gray-500">{a.slug}</span></td><td className={tdCls}>{chk(a.id, a.active)}</td></tr>
                  ))}</tbody></TableWrap>
                <div className="mt-3"><button className={btnPrimary} type="submit">Enregistrer</button></div>
              </form>
            )}
            <details className="mt-4 rounded-lg border border-gray-200 p-3"><summary className="min-h-[44px] cursor-pointer py-2 text-sm font-semibold">Ajouter un artiste</summary>
              <form action={createArtistAction} className="mt-3 grid gap-3 sm:grid-cols-2">
                <div><label className={labelCls} htmlFor="aslug">Identifiant d&apos;URL</label><input id="aslug" name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="aname">Nom</label><input id="aname" name="name" required maxLength={120} className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="aweb">Site (https)</label><input id="aweb" name="website" type="url" maxLength={300} className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="amail">E-mail de contact (privé)</label><input id="amail" name="contact_email" type="email" maxLength={200} className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="aroy">Redevance % (privé)</label><input id="aroy" name="royalty" inputMode="decimal" maxLength={6} className={inputCls} /></div>
                <label className="inline-flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" name="sample" className="h-5 w-5" />Artiste d&apos;EXEMPLE</label>
                <div className="sm:col-span-2"><button className={btnSecondary} type="submit">Ajouter</button></div>
              </form></details>
          </Card>
          <Card title="Collections">
            {r.data.collections.length === 0 ? <Empty>Aucune collection.</Empty> : (
              <form action={toggleReferencesAction}>
                <input type="hidden" name="table" value="collections" />
                <TableWrap><thead><tr><th className={thCls}>Nom</th><th className={thCls}>Visible</th></tr></thead>
                  <tbody className="divide-y divide-gray-200">{r.data.collections.map((c) => (
                    <tr key={c.id}><td className={tdCls}><input type="hidden" name="id" value={c.id} />{c.name_fr} {c.sample ? <Badge tone="warn">exemple</Badge> : null}<span className="block text-xs text-gray-500">{c.slug}</span></td><td className={tdCls}>{chk(c.id, c.active)}</td></tr>
                  ))}</tbody></TableWrap>
                <div className="mt-3"><button className={btnPrimary} type="submit">Enregistrer</button></div>
              </form>
            )}
            <details className="mt-4 rounded-lg border border-gray-200 p-3"><summary className="min-h-[44px] cursor-pointer py-2 text-sm font-semibold">Ajouter une collection</summary>
              <form action={createCollectionAction} className="mt-3 grid gap-3 sm:grid-cols-2">
                <div><label className={labelCls} htmlFor="cslug">Identifiant d&apos;URL</label><input id="cslug" name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="cnes">Nom (espagnol)</label><input id="cnes" name="name_es" required maxLength={120} className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="cnfr">Nom (français)</label><input id="cnfr" name="name_fr" required maxLength={120} className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="cnen">Nom (anglais)</label><input id="cnen" name="name_en" required maxLength={120} className={inputCls} /></div>
                <label className="inline-flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" name="sample" className="h-5 w-5" />Collection d&apos;EXEMPLE</label>
                <div className="sm:col-span-2"><button className={btnSecondary} type="submit">Ajouter</button></div>
              </form></details>
          </Card>
        </div>
      )}
    </>
  );
});
