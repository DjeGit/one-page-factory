import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import ArtworkForm from '@/app/admin/wallcolorstudio/_components/ArtworkForm';
import { Card, DbState, Flash, PageHeader, btnGhost, labelCls } from '@/app/admin/wallcolorstudio/_components/ui';
import { deleteArtworkAction, updateArtworkAction } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Modifier une œuvre' };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default withAdminAuth(async function EditArtwork({ params, searchParams }: { params: { id: string }; searchParams: { f?: string } }) {
  if (!UUID.test(params.id)) notFound();
  const r = await load(async () => {
    const [art] = await query<Record<string, any>>('select * from public.artworks where id = $1', [params.id]);
    if (!art) return null;
    return {
      art,
      artists: await query<Record<string, any>>('select id, name, sample from public.artists order by name'),
      collections: await query<Record<string, any>>('select id, name_fr from public.collections order by sort_order, name_fr'),
      selected: (await query<{ collection_id: string }>('select collection_id from public.artwork_collections where artwork_id = $1', [params.id])).map((x) => x.collection_id),
    };
  });
  if (r.state === 'ok' && !r.data) notFound();
  return (
    <>
      <p className="mb-2"><Link href="/admin/wallcolorstudio/creations" className="text-sm font-semibold text-primary-700 underline">← Catalogue</Link></p>
      <PageHeader title={r.state === 'ok' ? r.data!.art.title_fr : 'Œuvre'} />
      <Flash code={searchParams.f} />
      {r.state !== 'ok' ? <DbState state={r.state} /> : (
        <div className="space-y-6">
          <ArtworkForm action={updateArtworkAction} artists={r.data!.artists} collections={r.data!.collections} selected={r.data!.selected} values={r.data!.art} submitLabel="Enregistrer" />
          <Card title="Supprimer">
            <form action={deleteArtworkAction} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="id" value={params.id} />
              <label className={`${labelCls} mb-0 inline-flex min-h-[44px] items-center gap-2`}><input type="checkbox" name="confirm" required className="h-5 w-5" />Je confirme la suppression définitive</label>
              <button type="submit" className={btnGhost}>Supprimer l&apos;œuvre</button>
            </form>
            <p className="mt-2 text-xs text-gray-500">Les produits liés restent mais perdent leur lien avec l&apos;œuvre. Préférez « non publiée » pour simplement la retirer du site.</p>
          </Card>
        </div>
      )}
    </>
  );
});
