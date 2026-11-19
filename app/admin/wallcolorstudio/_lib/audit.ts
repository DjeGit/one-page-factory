import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import type { PoolClient } from 'pg';

export interface AuditEntry {
  action: string; // ex. 'order.status'
  entityType: string; // ex. 'order'
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}

/** Acteur inscrit dans le journal : l'admin d'OPF n'a qu'un seul compte, pas d'identité individuelle. */
export const ACTOR = 'opf-admin';

/** Empreinte non réversible de l'IP (OPF est derrière Nginx : x-real-ip). Aucune IP en clair dans la base. */
function ipHash(): string {
  let ip = 'local';
  try {
    const h = headers();
    ip = (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? 'local').trim().slice(0, 64);
  } catch {
    /* hors requête */
  }
  return createHash('sha256').update(`wcs|${ip}`).digest('hex').slice(0, 24);
}

/** Écrit dans audit_log DANS la transaction de l'action : pas de modification sans trace. */
export async function audit(client: PoolClient, e: AuditEntry): Promise<void> {
  await client.query(
    `insert into public.audit_log (actor, actor_role, action, entity_type, entity_id, before, after, ip_hash)
     values ($1, 'owner', $2, $3, $4, $5::jsonb, $6::jsonb, $7)`,
    [
      ACTOR,
      e.action,
      e.entityType,
      e.entityId ?? null,
      e.before === undefined ? null : JSON.stringify(e.before),
      e.after === undefined ? null : JSON.stringify(e.after),
      ipHash(),
    ],
  );
}

/** Pose l'auteur lu par le trigger d'historique des statuts. À appeler au début de la transaction. */
export async function setActor(client: PoolClient): Promise<void> {
  await client.query(`select set_config('app.actor', $1, true)`, [ACTOR]);
}
