import TrendsManager from '@/components/admin/market/TrendsManager';
import { withAdminAuth } from '@/app/admin/admin-guard';

export const dynamic = 'force-dynamic';

export default withAdminAuth(function TrendsPage() {
  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-black text-gray-900">Sélection</h1>
        <p className="text-gray-500 mt-1">
          Les produits que tu choisis pour Tendpick, par catégorie. ★ = vedette de la catégorie (une seule). OUI lance la création
          automatique de la fiche, puis la mise en ligne 12 h plus tard. Les produits « Amazon seulement » (sans annonce AliExpress) ne
          passent pas encore par ce flux. Les refusés sont archivés (jamais supprimés) et peuvent revenir.
        </p>
      </div>
      <TrendsManager />
    </div>
  );
});
