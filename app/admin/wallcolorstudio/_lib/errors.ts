import { WcsDbNotConfiguredError } from '@/lib/wcs-db';
import type { FLASH } from './flash';

/** Convertit une erreur de base en code de message (sans jamais afficher le détail technique). */
export function errorCode(e: unknown): keyof typeof FLASH & string {
  if (e instanceof WcsDbNotConfiguredError) return 'db';
  const code = (e as { code?: string } | null)?.code;
  if (code === '23505') return 'conflict';
  if (code === '23514' || code === '22P02' || code === '22001' || code === '23502' || code === '23503') return 'invalid';
  console.error('[wcs-admin] erreur d\'action :', e instanceof Error ? e.message : e);
  return 'db';
}
