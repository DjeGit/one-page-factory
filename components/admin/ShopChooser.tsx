import { WCS_LOGO_DATA_URI } from './wcs-logo';

/**
 * Écran affiché à la première connexion de la journée : deux logos, l'un sous l'autre.
 * Un clic mémorise le choix jusqu'à minuit et ouvre l'administration du site choisi.
 * Liens <a> simples (pas de <Link>) : on ne veut surtout pas de préchargement d'une route qui pose un cookie.
 */
function TendpickLogo() {
  return (
    <span className="flex items-center justify-center gap-4">
      <svg viewBox="0 0 48 48" className="h-16 w-16" aria-hidden="true">
        <circle cx="17" cy="24" r="13" fill="#1B2A4A" opacity="0.94" />
        <circle cx="31" cy="24" r="13" fill="#FF6B35" opacity="0.94" />
      </svg>
      <span className="text-5xl font-extrabold lowercase leading-none tracking-tight" style={{ color: '#1B2A4A' }}>
        tendpick
      </span>
    </span>
  );
}

export default function ShopChooser() {
  const card =
    'block w-full rounded-2xl bg-white px-8 py-10 shadow-xl ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-primary-400';
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-primary-950 flex items-center justify-center p-4">
      <main className="w-full max-w-xl">
        <h1 className="mb-8 text-center text-xl font-semibold text-white/90">Quel site voulez-vous administrer ?</h1>
        <div className="space-y-6">
          <a href="/api/admin/choose-shop?to=tendpick" className={card} aria-label="Administrer Tendpick">
            <TendpickLogo />
          </a>
          <a href="/api/admin/choose-shop?to=wcs" className={card} aria-label="Administrer Wall Color Studio">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={WCS_LOGO_DATA_URI} alt="Wall Color Studio" className="mx-auto h-16 w-auto max-w-full" />
          </a>
        </div>
      </main>
    </div>
  );
}
