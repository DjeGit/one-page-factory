'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/app/admin/wallcolorstudio/_lib/guard';
import { withTransaction } from '@/lib/wcs-db';
import { audit } from '@/app/admin/wallcolorstudio/_lib/audit';
import { errorCode } from '@/app/admin/wallcolorstudio/_lib/errors';
import { flashRedirect } from '@/app/admin/wallcolorstudio/_lib/flash';
import { parseEuroToCents } from '@/app/admin/wallcolorstudio/_lib/format';
import { applyFeatures } from '@/app/admin/wallcolorstudio/_lib/features-service';

const BACK = '/admin/wallcolorstudio/reglages';

/** Active / désactive les fonctions du site (liste complète des cases cochées). Une fonction « pas encore prête » ne peut pas être activée. */
export async function saveFeaturesAction(fd: FormData) {
  requireAdmin();
  const wanted = new Set<string>();
  // forEach plutôt que for…of : le tsconfig d'OPF n'a pas de « target » (ES5 par défaut), qui refuse d'itérer FormData.
  fd.forEach((v, k) => {
    if (typeof v === 'string' && k.startsWith('feat__') && /^[a-z][a-z0-9_]*$/.test(k.slice(6))) wanted.add(k.slice(6));
  });
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const r = await applyFeatures(c, wanted);
      if (r.changes.length) await audit(c, { action: 'features.update', entityType: 'site_features', entityId: 'wallcolorstudio', after: r.changes });
      return r.refused.length ? 'feature_not_ready' : 'feature_saved';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(BACK);
  flashRedirect(BACK, code);
}

const settingsSchema = z.object({
  threshold: z.string().transform((s, ctx) => {
    const c = parseEuroToCents(s);
    if (c === null) { ctx.addIssue({ code: 'custom', message: 'montant invalide' }); return z.NEVER; }
    return c;
  }),
  reviewHours: z.coerce.number().int().min(1).max(240),
  leadDays: z.coerce.number().int().min(0).max(90),
  alertEmail: z.string().trim().max(200).refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'e-mail invalide'),
});

/** Réglages publics et d'alerte (public.site_settings). Valeurs validées par zod avant écriture. */
export async function saveSettingsAction(fd: FormData) {
  requireAdmin();
  const p = settingsSchema.safeParse(Object.fromEntries(fd.entries()));
  if (!p.success) flashRedirect(BACK, 'invalid');
  const v = p.data;
  let code: string;
  try {
    code = await withTransaction(async (c) => {
      const before = (await c.query(`select key, value from public.site_settings where key in ('free_shipping_threshold_cents','human_review_hours','production_lead_days','alert_email')`)).rows;
      const set = (key: string, value: unknown, isPublic: boolean) =>
        c.query(
          `insert into public.site_settings (key, value, is_public) values ($1, $2::jsonb, $3)
           on conflict (key) do update set value = excluded.value`,
          [key, JSON.stringify(value), isPublic],
        );
      await set('free_shipping_threshold_cents', v.threshold, true);
      await set('human_review_hours', v.reviewHours, true);
      await set('production_lead_days', v.leadDays, true);
      await set('alert_email', v.alertEmail, false);
      await audit(c, { action: 'settings.update', entityType: 'site_settings', entityId: 'wallcolorstudio', before, after: { threshold: v.threshold, reviewHours: v.reviewHours, leadDays: v.leadDays, alertEmail: v.alertEmail ? '(défini)' : '' } });
      return 'saved';
    });
  } catch (e) {
    code = errorCode(e);
  }
  revalidatePath(BACK);
  flashRedirect(BACK, code);
}
