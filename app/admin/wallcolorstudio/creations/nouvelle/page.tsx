import type { Metadata } from 'next';
import Link from 'next/link';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import ArtworkForm from '@/app/admin/wallcolorstudio/_components/ArtworkForm';
import { DbState, Flash, PageHeader } from '@/app/admin/wallcolorstudio/_components/ui';
import { createArtworkAction } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Nouvelle œuvre' };

export default withAdminAuth(async function NewArtwork({ searchParams }: { searchParams: { f?: string } }) {
  const r = await load(async () => ({
    artists: await query<Record<string, any>>('select id, name, sample from public.artists order by name'),
    collections: await query<Record<string, any>>('select id, name_fr from public.collections order by sort_order, name_fr'),
  }));
  return (
    <>
      <p className="mb-2"><Link href="/admin/wallcolorstudio/creations" className="text-sm font-semibold text-primary-700 underline">← Catalogue</Link></p>
      <PageHeader title="Nouvelle œuvre" />
      <Flash code={searchParams.f} />
      {r.state !== 'ok' ? <DbState state={r.state} /> : <ArtworkForm action={createArtworkAction} artists={r.data.artists} collections={r.data.collections} submitLabel="Créer l'œuvre" />}
    </>
  );
});
