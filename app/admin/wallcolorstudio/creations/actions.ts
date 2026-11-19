'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/app/admin/wallcolorstudio/_lib/guard';
import { withTransaction } from '@/lib/wcs-db';
import { audit } from '@/app/admin/wallcolorstudio/_lib/audit';
import { errorCode } from '@/app/admin/wallcolorstudio/_lib/errors';
import { flashRedirect } from '@/app/admin/wallcolorstudio/_lib/flash';

const BASE = '/admin/wallcolorstudio/creations';
const uuid = z.string().uuid();
const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80);
const opt = (max: number) => z.string().trim().max(max).transform((s) => (s === '' ? null : s)).nullable().optional();
const list = (itemRe: RegExp, maxItems: number, maxLen: number) =>
  z.string().transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean)).refine(
    (a) => a.length <= maxItems && a.every((x) => x.length <= maxLen && itemRe.test(x)),
  );

const artworkSchema = z.object({
  slug,
  title_es: z.string().trim().min(1).max(160),
  title_fr: z.string().trim().min(1).max(160),
  title_en: z.string().trim().min(1).max(160),
  description_es: opt(2000), description_fr: opt(2000), description_en: opt(2000),
  artist_id: z.union([uuid, z.literal('')]).transform((v) => v || null),
  tags: list(/^[^<>]+$/, 20, 40),
  dominant_colors: list(/^#[0-9A-Fa-f]{6}$/, 8, 7),
  rights_status: z.enum(['own', 'licensed', 'public_domain', 'pending']),
  license_notes: opt(1000),
  image_asset_id: z.union([uuid, z.literal('')]).transform((v) => v || null),
});

function parseArtwork(fd: FormData) {
  const p = artworkSchema.safeParse(Object.fromEntries(fd.entries()));
  const collections = fd.getAll('collection').map(String);
  if (!p.success || !collections.every((c) => uuid.safeParse(c).success)) return null;
  return { ...p.data, active: fd.has('active'), sample: fd.has('sample'), collections };
}

export async function createArtworkAction(fd: FormData) {
  requireAdmin();
  const v = parseArtwork(fd);
  if (!v) flashRedirect(`${BASE}/nouvelle`, 'invalid');
  if (v.active && v.rights_status === 'pending') flashRedirect(`${BASE}/nouvelle`, 'rights');
  let id: string | null = null;
  let code = 'created';
  try {
    id = await withTransaction(async (c) => {
      const r = (
        await c.query(
          `insert into public.artworks (slug, artist_id, title_es, title_fr, title_en, description_es, description_fr, description_en,
              tags, dominant_colors, image_asset_id, rights_status, license_notes, active, sample, published_at)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15, case when $14 then now() else null end) returning id`,
          [v.slug, v.artist_id, v.title_es, v.title_fr, v.title_en, v.description_es ?? null, v.description_fr ?? null, v.description_en ?? null,
           v.tags, v.dominant_colors, v.image_asset_id, v.rights_status, v.license_notes ?? null, v.active, v.sample],
        )
      ).rows[0];
      for (const col of v.collections) await c.query('insert into public.artwork_collections (artwork_id, collection_id) values ($1, $2) on conflict do nothing', [r.id, col]);
      await audit(c, { action: 'artwork.create', entityType: 'artwork', entityId: r.id, after: { slug: v.slug, active: v.active, rights_status: v.rights_status } });
      return r.id as string;
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(BASE);
  if (id) flashRedirect(`${BASE}/${id}`, 'created');
  flashRedirect(`${BASE}/nouvelle`, code);
}

export async function updateArtworkAction(fd: FormData) {
  requireAdmin();
  const idp = uuid.safeParse(fd.get('id'));
  if (!idp.success) flashRedirect(BASE, 'invalid');
  const id = idp.data;
  const v = parseArtwork(fd);
  if (!v) flashRedirect(`${BASE}/${id}`, 'invalid');
  if (v.active && v.rights_status === 'pending') flashRedirect(`${BASE}/${id}`, 'rights');
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const before = (await c.query('select slug, active, rights_status, artist_id from public.artworks where id = $1 for update', [id])).rows[0];
      if (!before) return 'not_found';
      await c.query(
        `update public.artworks set slug=$2, artist_id=$3, title_es=$4, title_fr=$5, title_en=$6, description_es=$7, description_fr=$8, description_en=$9,
            tags=$10, dominant_colors=$11, image_asset_id=$12, rights_status=$13, license_notes=$14, active=$15, sample=$16,
            published_at = case when $15 and published_at is null then now() else published_at end
          where id = $1`,
        [id, v.slug, v.artist_id, v.title_es, v.title_fr, v.title_en, v.description_es ?? null, v.description_fr ?? null, v.description_en ?? null,
         v.tags, v.dominant_colors, v.image_asset_id, v.rights_status, v.license_notes ?? null, v.active, v.sample],
      );
      await c.query('delete from public.artwork_collections where artwork_id = $1', [id]);
      for (const col of v.collections) await c.query('insert into public.artwork_collections (artwork_id, collection_id) values ($1, $2) on conflict do nothing', [id, col]);
      await audit(c, { action: 'artwork.update', entityType: 'artwork', entityId: id, before, after: { slug: v.slug, active: v.active, rights_status: v.rights_status, artist_id: v.artist_id } });
      return 'saved';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(BASE);
  flashRedirect(`${BASE}/${id}`, code);
}

export async function deleteArtworkAction(fd: FormData) {
  requireAdmin();
  const idp = uuid.safeParse(fd.get('id'));
  if (!idp.success) flashRedirect(BASE, 'invalid');
  const id = idp.data;
  if (!fd.has('confirm')) flashRedirect(`${BASE}/${id}`, 'invalid');
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const before = (await c.query('delete from public.artworks where id = $1 returning slug, title_fr, active', [id])).rows[0];
      if (!before) return 'not_found';
      await audit(c, { action: 'artwork.delete', entityType: 'artwork', entityId: id, before });
      return 'deleted';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(BASE);
  flashRedirect(code === 'deleted' ? BASE : `${BASE}/${id}`, code);
}

/* ------------------------------------------------------------ artistes et collections */

const REF = `${BASE}/references`;

export async function createArtistAction(fd: FormData) {
  requireAdmin();
  const p = z
    .object({
      slug, name: z.string().trim().min(1).max(120),
      website: z.string().trim().max(300).regex(/^(https:\/\/\S+)?$/),
      contact_email: z.string().trim().max(200).email().or(z.literal('')),
      royalty: z.string().trim().regex(/^(\d{1,2}([.,]\d{1,2})?|100)?$/),
    })
    .safeParse(Object.fromEntries(fd.entries()));
  if (!p.success) flashRedirect(REF, 'invalid');
  const v = p.data;
  const royalty = v.royalty ? Number(v.royalty.replace(',', '.')) : null;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const r = (await c.query('insert into public.artists (slug, name, website, sample) values ($1, $2, $3, $4) returning id', [v.slug, v.name, v.website || null, fd.has('sample')])).rows[0];
      if (v.contact_email || royalty !== null) await c.query('insert into public.artists_private (artist_id, contact_email, royalty_percent) values ($1, $2, $3)', [r.id, v.contact_email || null, royalty]);
      await audit(c, { action: 'artist.create', entityType: 'artist', entityId: r.id, after: { slug: v.slug, name: v.name } });
      return 'created';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(REF);
  flashRedirect(REF, code);
}

export async function createCollectionAction(fd: FormData) {
  requireAdmin();
  const p = z
    .object({ slug, name_es: z.string().trim().min(1).max(120), name_fr: z.string().trim().min(1).max(120), name_en: z.string().trim().min(1).max(120) })
    .safeParse(Object.fromEntries(fd.entries()));
  if (!p.success) flashRedirect(REF, 'invalid');
  const v = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const r = (await c.query('insert into public.collections (slug, name_es, name_fr, name_en, sample) values ($1,$2,$3,$4,$5) returning id', [v.slug, v.name_es, v.name_fr, v.name_en, fd.has('sample')])).rows[0];
      await audit(c, { action: 'collection.create', entityType: 'collection', entityId: r.id, after: v });
      return 'created';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(REF);
  flashRedirect(REF, code);
}

/** Active / désactive en lot (artistes ou collections). */
export async function toggleReferencesAction(fd: FormData) {
  requireAdmin();
  const table = fd.get('table');
  if (table !== 'artists' && table !== 'collections') flashRedirect(REF, 'invalid');
  const ids = fd.getAll('id').map(String);
  if (!ids.length || !ids.every((i) => uuid.safeParse(i).success)) flashRedirect(REF, 'invalid');
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      for (const id of ids) {
        const act = fd.has(`act__${id}`);
        const cur = (await c.query(`select active from public.${table} where id = $1 for update`, [id])).rows[0]; // `table` est restreint à 2 valeurs fixes ci-dessus
        if (!cur || cur.active === act) continue;
        await c.query(`update public.${table} set active = $2 where id = $1`, [id, act]);
        await audit(c, { action: `${table === 'artists' ? 'artist' : 'collection'}.update`, entityType: table === 'artists' ? 'artist' : 'collection', entityId: id, before: cur, after: { active: act } });
      }
      return 'saved';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(REF);
  flashRedirect(REF, code);
}
