import { WcsDbNotConfiguredError, isWcsDbConfigured } from '@/lib/wcs-db';

/** Résultat de chargement d'une page : jamais de fausses données quand la base est absente ou en erreur. */
export type Loaded<T> = { state: 'ok'; data: T } | { state: 'no-db' } | { state: 'error' };

export async function load<T>(fn: () => Promise<T>): Promise<Loaded<T>> {
  if (!isWcsDbConfigured()) return { state: 'no-db' };
  try {
    return { state: 'ok', data: await fn() };
  } catch (e) {
    if (e instanceof WcsDbNotConfiguredError) return { state: 'no-db' };
    // Le détail reste dans les journaux du serveur ; la page affiche un message générique.
    console.error('[wcs-admin] erreur de base :', e instanceof Error ? e.message : e);
    return { state: 'error' };
  }
}
