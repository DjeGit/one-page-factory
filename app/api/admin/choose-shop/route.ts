import { NextRequest, NextResponse } from 'next/server';
import { isValidAdminCookie } from '@/lib/admin-auth';
import { HUB_COOKIE, hubTarget, todayInMadrid } from '@/lib/admin-hub';

/**
 * Choix du site d'administration (écran des deux logos).
 *  GET  ?to=tendpick | wcs : mémorise le choix pour la journée, puis ouvre l'admin correspondant ;
 *  POST to=reset            : efface le choix, l'écran de choix revient (bouton « Changer de site »).
 * Réservé à un administrateur connecté ; destinations en liste blanche ; redirection relative (reste sur le domaine du back-office).
 */
function respond(req: NextRequest, choice: string | null): NextResponse {
  if (!isValidAdminCookie(req.cookies.get('admin_auth')?.value)) {
    return new NextResponse(null, { status: 303, headers: { Location: '/admin' } });
  }
  const target = hubTarget(choice);
  if (!target) return new NextResponse(null, { status: 303, headers: { Location: '/admin' } });
  const res = new NextResponse(null, { status: 303, headers: { Location: target.path } });
  if (target.choice === 'reset') {
    res.cookies.delete(HUB_COOKIE);
  } else {
    res.cookies.set(HUB_COOKIE, todayInMadrid(), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24,
    });
  }
  return res;
}

export async function GET(req: NextRequest) {
  return respond(req, req.nextUrl.searchParams.get('to'));
}

export async function POST(req: NextRequest) {
  let to: string | null = null;
  try {
    to = String((await req.formData()).get('to') ?? '') || null;
  } catch {
    to = null;
  }
  return respond(req, to);
}
