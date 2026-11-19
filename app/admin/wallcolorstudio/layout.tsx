import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import SubNav from '@/app/admin/wallcolorstudio/_components/SubNav';

export const metadata: Metadata = { title: 'Wall Color Studio', robots: { index: false, follow: false } };

// Ce layout n'AUTHENTIFIE rien : app/admin/layout.tsx d'OPF affiche la connexion, chaque page est enveloppée par withAdminAuth()
// (garde exigée par tests/admin-page-guard.test.ts d'OPF) et chaque Server Action appelle requireAdmin().
export default function WallColorStudioLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SubNav />
      <div className="p-8">{children}</div>
    </>
  );
}
