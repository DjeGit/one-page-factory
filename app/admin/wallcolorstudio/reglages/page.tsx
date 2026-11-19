import type { Metadata } from 'next';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { isShopApiConfigured } from '@/lib/wcs-shop';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import { centsToInput, dt, num } from '@/app/admin/wallcolorstudio/_lib/format';
import { Badge, Card, DbState, Flash, PageHeader, btnPrimary, inputCls, labelCls } from '@/app/admin/wallcolorstudio/_components/ui';
import type { FeatureRow } from '@/app/admin/wallcolorstudio/_lib/features-service';
import { saveFeaturesAction, saveSettingsAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Réglages' };

async function loadAll() {
  const [features, settings] = await Promise.all([
    query<FeatureRow>(`select feature, enabled, ready, label, description, updated_at from public.site_features where site = 'wallcolorstudio' order by ready desc, label`),
    query<{ key: string; value: unknown }>(`select key, value from public.site_settings`),
  ]);
  return { features, settings: Object.fromEntries(settings.map((s) => [s.key, s.value])) as Record<string, unknown> };
}

export default withAdminAuth(async function SettingsPage({ searchParams }: { searchParams: { f?: string } }) {
  const r = await load(loadAll);
  const shopKey = isShopApiConfigured();
  return (
    <>
      <PageHeader title="Réglages et fonctions du site" subtitle="Activez ou désactivez les fonctions de la boutique Wall Color Studio. Cela ne touche jamais Tendpick." />
      <Flash code={searchParams.f} />
      {r.state !== 'ok' ? <DbState state={r.state} /> : (
        <div className="space-y-6">
          <Card title="Fonctions du site">
            <form action={saveFeaturesAction}>
              <ul className="divide-y divide-gray-200">
                {r.data.features.map((f) => (
                  <li key={f.feature} className="flex items-start gap-3 py-3">
                    <input id={`f-${f.feature}`} type="checkbox" name={`feat__${f.feature}`} defaultChecked={f.enabled} disabled={!f.ready && !f.enabled} className="mt-1 h-5 w-5 accent-primary-600" />
                    <label htmlFor={`f-${f.feature}`} className="min-w-0 flex-1 text-sm">
                      <span className="font-semibold text-gray-900">{f.label ?? f.feature}</span>{' '}
                      {f.ready ? <Badge tone="ok">Prête</Badge> : <Badge tone="warn">Pas encore codée</Badge>}
                      <span className="block text-gray-500">{f.description}</span>
                      {f.updated_at ? <span className="block text-xs text-gray-400">modifiée le {dt(f.updated_at)}</span> : null}
                    </label>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-gray-500">Une fonction « pas encore codée » ne peut pas être activée. Le site relit ces choix toutes les 30 secondes. Chaque changement est inscrit au journal.</p>
              <div className="mt-3"><button className={btnPrimary} type="submit">Enregistrer les fonctions</button></div>
            </form>
          </Card>

          <Card title="Réglages de la boutique">
            <form action={saveSettingsAction} className="grid gap-3 sm:grid-cols-2">
              <div><label className={labelCls} htmlFor="threshold">Livraison offerte à partir de (€)</label>
                <input id="threshold" name="threshold" required inputMode="decimal" defaultValue={centsToInput(num(r.data.settings.free_shipping_threshold_cents))} className={inputCls} />
                <p className="mt-1 text-xs text-gray-500">Valeur de départ du plan, à valider avec la marge réelle.</p></div>
              <div><label className={labelCls} htmlFor="reviewHours">Revue humaine du fichier (heures ouvrées)</label>
                <input id="reviewHours" name="reviewHours" type="number" min={1} max={240} required defaultValue={num(r.data.settings.human_review_hours) || 24} className={inputCls} /></div>
              <div><label className={labelCls} htmlFor="leadDays">Délai de fabrication annoncé (jours ouvrés)</label>
                <input id="leadDays" name="leadDays" type="number" min={0} max={90} required defaultValue={num(r.data.settings.production_lead_days)} className={inputCls} />
                <p className="mt-1 text-xs text-gray-500">Provisoire tant que l&apos;atelier ne l&apos;a pas confirmé.</p></div>
              <div><label className={labelCls} htmlFor="alertEmail">E-mail des alertes (privé)</label>
                <input id="alertEmail" name="alertEmail" type="email" maxLength={200} defaultValue={typeof r.data.settings.alert_email === 'string' ? r.data.settings.alert_email : ''} className={inputCls} />
                <p className="mt-1 text-xs text-gray-500">Les alertes par e-mail ne sont pas encore envoyées (Brevo non branché).</p></div>
              <div className="sm:col-span-2"><button className={btnPrimary} type="submit">Enregistrer les réglages</button></div>
            </form>
          </Card>
        </div>
      )}

      <Card title="État des branchements" className="mt-6">
        <ul className="space-y-2 text-sm">
          <li className="flex items-center gap-2">{r.state === 'ok' ? <Badge tone="ok">Branché</Badge> : <Badge tone="bad">Non branché</Badge>} Base de données Wall Color Studio (WCS_DATABASE_URL)</li>
          <li className="flex items-center gap-2">{shopKey ? <Badge tone="ok">Clé présente</Badge> : <Badge tone="warn">Absente</Badge>} Clé interne vers la boutique (WCS_INTERNAL_API_KEY) : aperçus et fichiers privés, remboursements</li>
          <li className="flex items-center gap-2"><Badge tone="bad">Non branché</Badge> Remboursement Stripe automatique : à faire dans le tableau de bord Stripe puis « Marquer comme effectué »</li>
          <li className="flex items-center gap-2"><Badge tone="bad">Non branché</Badge> E-mails clients et alertes (Brevo) : aucun e-mail n&apos;est envoyé par ce module</li>
        </ul>
      </Card>
    </>
  );
});
