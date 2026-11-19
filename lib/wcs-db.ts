/**
 * Wall Color Studio : second pool Postgres du back-office OPF (base de la BOUTIQUE, pas celle de Tendpick).
 *
 * Même style que lib/db.ts d'OPF (pg, pool unique conservé entre rechargements), avec UNE différence voulue :
 * AUCUNE erreur à l'import. Si WCS_DATABASE_URL est absent, OPF démarre et se construit normalement (Tendpick n'est pas
 * affecté) ; l'erreur claire WcsDbNotConfiguredError n'est levée qu'au premier usage réel, et les pages du module
 * l'attrapent pour afficher « base non connectée » au lieu de fausses données.
 *
 * WCS_DATABASE_URL : même format que DATABASE_URL (Supabase > Settings > Database > Connection string, « Session pooler »,
 * port 5432, du PROJET Supabase de Wall Color Studio). Jamais le « Transaction pooler » (6543).
 * Cette connexion contourne la RLS (rôle postgres) : SERVEUR UNIQUEMENT, jamais importée dans un composant client.
 * WCS_DATABASE_SSL : 'require' (défaut hors localhost) | 'disable'.
 */
import { Pool, type PoolClient, type QueryResultRow } from 'pg';

export class WcsDbNotConfiguredError extends Error {
  readonly code = 'WCS_DB_NOT_CONFIGURED';
  constructor() {
    super("WCS_DATABASE_URL est absent : la base de Wall Color Studio n'est pas connectée.");
    this.name = 'WcsDbNotConfiguredError';
  }
}

declare global {
  // eslint-disable-next-line no-var
  var _wcsPgPool: Pool | undefined;
}

export function isWcsDbConfigured(): boolean {
  return Boolean(process.env.WCS_DATABASE_URL && process.env.WCS_DATABASE_URL.trim());
}

function ssl(url: string): false | { rejectUnauthorized: boolean } {
  if ((process.env.WCS_DATABASE_SSL ?? '').toLowerCase() === 'disable') return false;
  try {
    const host = new URL(url).hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return false;
  } catch {
    /* URL illisible : pg renverra sa propre erreur */
  }
  return { rejectUnauthorized: false }; // comme lib/db.ts d'OPF (requis pour Supabase)
}

/** Pool créé au premier appel. Lève WcsDbNotConfiguredError si WCS_DATABASE_URL manque. */
export function getWcsPool(): Pool {
  if (global._wcsPgPool) return global._wcsPgPool;
  if (!isWcsDbConfigured()) throw new WcsDbNotConfiguredError();
  const url = process.env.WCS_DATABASE_URL as string;
  const pool = new Pool({
    connectionString: url,
    ssl: ssl(url),
    max: 4, // petit pool : OPF et la boutique se partagent les connexions du plan Supabase
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 15_000,
  });
  pool.on('error', (err) => console.error('[WCS DB] Erreur pool inattendue:', err.message));
  global._wcsPgPool = pool;
  return pool;
}

/** Requête paramétrée ($1, $2…). Ne JAMAIS concaténer d'entrée utilisateur dans `text`. */
export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  const result = await getWcsPool().query<T>(text, params as unknown[]);
  return result.rows;
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await query<T>(text, params))[0] ?? null;
}

export async function withClient<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getWcsPool().connect();
  try {
    return await fn(client);
  } finally {
    client.release();
  }
}

/** Transaction : COMMIT si succès, ROLLBACK si exception. */
export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  return withClient(async (client) => {
    await client.query('BEGIN');
    try {
      const out = await fn(client);
      await client.query('COMMIT');
      return out;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    }
  });
}
