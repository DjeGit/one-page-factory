import MarketSwitcher from '@/components/admin/MarketSwitcher';
import ShopSwitch from '@/components/admin/ShopSwitch';
import { WCS_LOGO_DATA_URI } from '@/components/admin/wcs-logo';

// Barre supérieure de l'admin : à gauche les deux logos (Tendpick / Wall Color Studio) pour changer de site à tout moment,
// à droite le sélecteur de marché de Tendpick.
export default function AdminHeader() {
  return (
    <header className="h-16 border-b border-gray-200 bg-white flex items-center justify-between px-6 flex-shrink-0">
      <ShopSwitch wcsLogoSrc={WCS_LOGO_DATA_URI} />
      <MarketSwitcher />
    </header>
  );
}
