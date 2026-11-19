'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { clsx } from 'clsx';

/**
 * Deux logos dans le bandeau du haut, sur TOUTES les pages de l'admin : un clic bascule entre Tendpick et Wall Color Studio.
 * Le site affiché est celui dont le logo est entouré. Le choix de la journée (écran du matin) n'est pas modifié : ce sont de simples liens.
 */
export default function ShopSwitch({ wcsLogoSrc }: { wcsLogoSrc: string }) {
  const pathname = usePathname() || '';
  const onWcs = pathname === '/admin/wallcolorstudio' || pathname.startsWith('/admin/wallcolorstudio/');
  const base = 'flex items-center h-11 rounded-xl px-3 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500';
  const on = 'bg-gray-100 ring-2 ring-primary-500';
  const off = 'opacity-60 hover:opacity-100 hover:bg-gray-50';
  return (
    <nav aria-label="Choix du site d'administration" className="flex items-center gap-2">
      <Link href="/admin" prefetch={false} aria-label="Administrer Tendpick" aria-current={!onWcs ? 'page' : undefined} className={clsx(base, !onWcs ? on : off)}>
        <svg viewBox="0 0 48 48" className="h-7 w-7 shrink-0" aria-hidden="true">
          <circle cx="17" cy="24" r="13" fill="#1B2A4A" opacity="0.94" />
          <circle cx="31" cy="24" r="13" fill="#FF6B35" opacity="0.94" />
        </svg>
        <span className="ml-2 text-xl font-extrabold lowercase leading-none tracking-tight" style={{ color: '#1B2A4A' }}>
          tendpick
        </span>
      </Link>
      <Link href="/admin/wallcolorstudio" prefetch={false} aria-label="Administrer Wall Color Studio" aria-current={onWcs ? 'page' : undefined} className={clsx(base, onWcs ? on : off)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={wcsLogoSrc} alt="Wall Color Studio" className="h-7 w-auto" />
      </Link>
    </nav>
  );
}
