import { NextRequest, NextResponse } from 'next/server';
import { isValidAdminCookie } from '@/lib/admin-auth';
import { WcsDbNotConfiguredError, withTransaction } from '@/lib/wcs-db';
import { WcsShopError, callShop } from '@/lib/wcs-shop';
import { audit } from '@/app/admin/wallcolorstudio/_lib/audit';

export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Téléchargement / aperçu d'un fichier privé de la boutique (original client, fichier d'impression, aperçu de panneau).
 * Session admin OPF obligatoire (cookie admin_auth, comparaison en temps constant par isValidAdminCookie).
 * Le module n'a pas la clé de stockage : il demande une URL signée de 60 s à la boutique (/api/internal/asset-url)
 * puis redirige. Les téléchargements (hors aperçu ?inline=1) sont inscrits au journal d'audit.
 */
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  if (!isValidAdminCookie(req.cookies.get('admin_auth')?.value)) {
    return NextResponse.json({ error: 'non autorisé' }, { status: 401, headers: NO_STORE });
  }
  if (!UUID.test(params.id)) return NextResponse.json({ error: 'identifiant invalide' }, { status: 400, headers: NO_STORE });
  try {
    const { url, kind } = await callShop<{ url: string; kind: string }>(`/api/internal/asset-url?id=${params.id}`);
    if (req.nextUrl.searchParams.get('inline') !== '1') {
      await withTransaction((c) => audit(c, { action: 'asset.download', entityType: 'asset', entityId: params.id, after: { kind } }));
    }
    return NextResponse.redirect(url, { status: 302, headers: NO_STORE });
  } catch (e) {
    if (e instanceof WcsDbNotConfiguredError) return NextResponse.json({ error: 'base Wall Color Studio non connectée' }, { status: 503, headers: NO_STORE });
    if (e instanceof WcsShopError) {
      if (e.kind === 'rejected' && e.status === 404) return NextResponse.json({ error: 'fichier introuvable' }, { status: 404, headers: NO_STORE });
      if (e.kind === 'rejected' && e.status === 501) return NextResponse.json({ error: 'fichier dans le stockage local de développement : non téléchargeable depuis OPF' }, { status: 501, headers: NO_STORE });
      return NextResponse.json({ error: 'boutique ou stockage indisponible' }, { status: 502, headers: NO_STORE });
    }
    console.error('[wcs-admin] assets :', e instanceof Error ? e.message : e);
    return NextResponse.json({ error: 'erreur serveur' }, { status: 500, headers: NO_STORE });
  }
}
