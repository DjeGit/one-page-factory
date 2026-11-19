'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const BASE = '/admin/wallcolorstudio';
const ITEMS: { href: string; label: string; exact?: boolean }[] = [
  { href: BASE, label: 'Tableau de bord', exact: true },
  { href: `${BASE}/commandes`, label: 'Commandes' },
  { href: `${BASE}/production`, label: 'Production' },
  { href: `${BASE}/produits`, label: 'Produits et prix' },
  { href: `${BASE}/creations`, label: 'Créations' },
  { href: `${BASE}/clients`, label: 'Clients' },
  { href: `${BASE}/stock`, label: 'Stock' },
  { href: `${BASE}/journal`, label: 'Journal' },
  { href: `${BASE}/reglages`, label: 'Réglages' },
];

/** Sous-menu du module (le menu latéral d'OPF n'a qu'une entrée « Wall Color Studio »). Aucune donnée, aucune requête. */
export default function SubNav() {
  const path = usePathname() ?? '';
  return (
    <nav aria-label="Wall Color Studio" className="flex flex-wrap gap-1 border-b border-gray-200 bg-white px-6 pt-3">
      <span className="mr-3 self-center text-sm font-black text-gray-900">Wall Color Studio</span>
      {ITEMS.map((i) => {
        const active = i.exact ? path === i.href : path.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? 'page' : undefined}
            className={`rounded-t-xl border-b-2 px-3 py-2 text-sm font-semibold transition-colors ${active ? 'border-primary-600 text-primary-700' : 'border-transparent text-gray-500 hover:text-gray-900'}`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
