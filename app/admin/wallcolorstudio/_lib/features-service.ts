/** Logique SQL des fonctions du site (sans dépendance à Next : testable avec une vraie base). Exécutée dans la transaction de l'appelant. */
import type { PoolClient } from 'pg';

export const SITE = 'wallcolorstudio';

export interface FeatureRow { feature: string; enabled: boolean; ready: boolean; label: string | null; description: string | null; updated_at: Date | null }

/**
 * Applique l'état demandé (liste COMPLÈTE des fonctions cochées). Règles :
 *  - on ne peut pas ACTIVER une fonction dont `ready` est faux (pas encore codée) : elle est signalée dans `refused` ;
 *  - on peut toujours désactiver ;
 *  - seules les lignes réellement modifiées sont écrites ; `changes` sert au journal d'audit.
 */
export async function applyFeatures(c: PoolClient, wanted: Set<string>): Promise<{ changes: { feature: string; from: boolean; to: boolean }[]; refused: string[] }> {
  const rows = (await c.query<FeatureRow>('select feature, enabled, ready from public.site_features where site = $1 for update', [SITE])).rows;
  const changes: { feature: string; from: boolean; to: boolean }[] = [];
  const refused: string[] = [];
  for (const r of rows) {
    const to = wanted.has(r.feature);
    if (to === r.enabled) continue;
    if (to && !r.ready) { refused.push(r.feature); continue; }
    await c.query(`update public.site_features set enabled = $3, updated_by = 'opf-admin' where site = $1 and feature = $2`, [SITE, r.feature, to]);
    changes.push({ feature: r.feature, from: r.enabled, to });
  }
  return { changes, refused };
}
