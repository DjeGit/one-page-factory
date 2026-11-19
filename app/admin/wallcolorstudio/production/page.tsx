import Link from 'next/link';
import type { Metadata } from 'next';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import { dt, num } from '@/app/admin/wallcolorstudio/_lib/format';
import { FILE_STATUS_LABEL, FINISH_LABEL, JOB_STATUS_LABEL, MATERIAL_LABEL } from '@/app/admin/wallcolorstudio/_lib/orders';
import { Badge, Card, DbState, Empty, Flash, PageHeader, TableWrap, btnGhost, btnPrimary, btnSecondary, inputCls, tdCls, thCls } from '@/app/admin/wallcolorstudio/_components/ui';
import { advanceJobAction, approveFileAction, flagFileAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Production' };
type Row = Record<string, any>;

async function loadQueue() {
  const [toCheck, jobs] = await Promise.all([
    query<Row>(
      `select p.id, p.panel_no, p.material_id, p.format_id, p.finish, p.file_status, p.file_review_message, p.dpi_status, p.dpi_effective,
              p.preview_asset_id, p.image_asset_id, o.id as order_id, o.order_number, o.status as order_status, o.file_check_due_at
         from public.order_panels p join public.orders o on o.id = p.order_id
        where o.status in ('paid','file_check','on_hold') and p.file_status <> 'approved'
        order by o.file_check_due_at nulls last, o.created_at, p.panel_no limit 100`,
    ),
    query<Row>(
      `select j.id, j.status, j.material_id, j.attempts, j.assigned_to, j.reprint_of, j.created_at, j.started_at, j.qc_note,
              p.panel_no, p.format_id, p.finish, p.hanging, o.id as order_id, o.order_number
         from public.production_jobs j join public.order_panels p on p.id = j.order_panel_id join public.orders o on o.id = j.order_id
        where j.status in ('queued','in_progress') order by j.material_id, j.created_at limit 200`,
    ),
  ]);
  return { toCheck, jobs };
}

export default withAdminAuth(async function ProductionPage({ searchParams }: { searchParams: { f?: string } }) {
  const r = await load(loadQueue);
  return (
    <>
      <PageHeader title="Production" subtitle="1) vérifier les fichiers, 2) fabriquer par support, 3) contrôle qualité. Une commande passe « En production » quand tous ses fichiers sont validés." />
      <Flash code={searchParams.f} />
      {r.state !== 'ok' ? <DbState state={r.state} /> : (
        <div className="space-y-6">
          <Card title={`Fichiers à vérifier (${r.data.toCheck.length})`}>
            {r.data.toCheck.length === 0 ? <Empty>Aucun fichier en attente.</Empty> : (
              <TableWrap>
                <thead><tr><th className={thCls}>Commande</th><th className={thCls}>Panneau</th><th className={thCls}>Qualité</th><th className={thCls}>Fichiers</th><th className={thCls}>Décision</th></tr></thead>
                <tbody className="divide-y divide-gray-200">
                  {r.data.toCheck.map((p) => {
                    const late = p.file_check_due_at && new Date(p.file_check_due_at) < new Date();
                    return (
                      <tr key={p.id}>
                        <td className={tdCls}><Link className="font-semibold text-primary-700 underline" href={`/admin/wallcolorstudio/commandes/${p.order_id}`}>{p.order_number}</Link>
                          {late ? <span className="ml-2"><Badge tone="bad">Délai dépassé</Badge></span> : null}
                          <span className="block text-xs text-gray-500">échéance {dt(p.file_check_due_at)}</span></td>
                        <td className={tdCls}>#{p.panel_no} · {MATERIAL_LABEL[p.material_id] ?? p.material_id} · {p.format_id}<span className="block text-xs text-gray-500">{FINISH_LABEL[p.finish ?? 'default'] ?? p.finish}</span></td>
                        <td className={tdCls}>{p.dpi_status ? <Badge tone={p.dpi_status === 'low' ? 'bad' : p.dpi_status === 'medium' ? 'warn' : 'ok'}>{p.dpi_status}{p.dpi_effective ? ` · ${Math.round(num(p.dpi_effective))} dpi` : ''}</Badge> : '—'}
                          <span className="mt-1 block"><Badge tone={p.file_status === 'needs_fix' || p.file_status === 'render_failed' ? 'bad' : 'neutral'}>{FILE_STATUS_LABEL[p.file_status] ?? p.file_status}</Badge></span></td>
                        <td className={tdCls}>
                          {p.preview_asset_id ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={`/api/admin/wallcolorstudio/assets/${p.preview_asset_id}?inline=1`} alt={`Aperçu du panneau ${p.panel_no}`} className="mb-1 h-16 w-auto rounded border border-gray-200" loading="lazy" />
                          ) : null}
                          {p.image_asset_id ? <a className="block font-semibold text-primary-700 underline" href={`/api/admin/wallcolorstudio/assets/${p.image_asset_id}`}>Fichier original</a> : <span className="text-xs text-gray-500">Pas de fichier enregistré</span>}
                        </td>
                        <td className={tdCls}>
                          <div className="flex flex-col gap-2">
                            <form action={approveFileAction}><input type="hidden" name="panelId" value={p.id} /><button className={btnPrimary} type="submit">Valider le fichier</button></form>
                            <form action={flagFileAction} className="flex flex-wrap items-end gap-2">
                              <input type="hidden" name="panelId" value={p.id} />
                              <label className="sr-only" htmlFor={`m-${p.id}`}>Message au client</label>
                              <input id={`m-${p.id}`} name="message" required minLength={5} maxLength={600} placeholder="Message au client (visible)" className={`${inputCls} w-56`} />
                              <button className={btnGhost} type="submit">À corriger</button>
                            </form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </TableWrap>
            )}
            <p className="mt-3 text-xs text-gray-500">« À corriger » met la commande « En attente du client ». Aucun e-mail n&apos;est envoyé (e-mails non branchés) : prévenez le client vous-même.</p>
          </Card>

          <Card title={`Fabrication (${r.data.jobs.length} tâche(s) ouverte(s))`}>
            {r.data.jobs.length === 0 ? <Empty>Rien à fabriquer.</Empty> : (
              <TableWrap>
                <thead><tr><th className={thCls}>Support</th><th className={thCls}>Commande</th><th className={thCls}>Panneau</th><th className={thCls}>État</th><th className={thCls}>Action</th></tr></thead>
                <tbody className="divide-y divide-gray-200">
                  {r.data.jobs.map((j) => (
                    <tr key={j.id}>
                      <td className={tdCls}>{MATERIAL_LABEL[j.material_id] ?? j.material_id}</td>
                      <td className={tdCls}><Link className="font-semibold text-primary-700 underline" href={`/admin/wallcolorstudio/commandes/${j.order_id}`}>{j.order_number}</Link></td>
                      <td className={tdCls}>#{j.panel_no} · {j.format_id}{j.reprint_of ? <span className="ml-2"><Badge tone="warn">Réimpression</Badge></span> : null}</td>
                      <td className={tdCls}><Badge tone={j.status === 'in_progress' ? 'info' : 'neutral'}>{JOB_STATUS_LABEL[j.status] ?? j.status}</Badge>{j.assigned_to ? <span className="block text-xs text-gray-500">{j.assigned_to}</span> : null}</td>
                      <td className={tdCls}>
                        {j.status === 'queued' ? (
                          <form action={advanceJobAction} className="flex flex-wrap items-end gap-2">
                            <input type="hidden" name="jobId" value={j.id} /><input type="hidden" name="action" value="start" />
                            <label className="sr-only" htmlFor={`a-${j.id}`}>Opérateur</label>
                            <input id={`a-${j.id}`} name="assignedTo" maxLength={60} placeholder="Opérateur (facultatif)" className={`${inputCls} w-40`} />
                            <button className={btnSecondary} type="submit">Démarrer</button>
                          </form>
                        ) : (
                          <div className="flex flex-col gap-2">
                            <form action={advanceJobAction} className="flex flex-wrap items-end gap-2">
                              <input type="hidden" name="jobId" value={j.id} /><input type="hidden" name="action" value="done" />
                              <label className="sr-only" htmlFor={`q-${j.id}`}>Contrôle qualité</label>
                              <select id={`q-${j.id}`} name="qc" className={`${inputCls} w-40`} defaultValue="pass"><option value="pass">Conforme</option><option value="fail">Non conforme</option></select>
                              <input name="note" maxLength={500} placeholder="Note (facultatif)" aria-label="Note de contrôle" className={`${inputCls} w-44`} />
                              <button className={btnPrimary} type="submit">Terminé</button>
                            </form>
                            <form action={advanceJobAction} className="flex flex-wrap items-end gap-2">
                              <input type="hidden" name="jobId" value={j.id} /><input type="hidden" name="action" value="reprint" />
                              <input name="note" required maxLength={500} placeholder="Motif de la réimpression" aria-label="Motif" className={`${inputCls} w-52`} />
                              <button className={btnGhost} type="submit">Rater / refaire</button>
                            </form>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
            <p className="mt-3 text-xs text-gray-500">Quand tous les panneaux d&apos;une commande sont terminés et conformes, la commande passe « Contrôle qualité » ; il reste à l&apos;expédier depuis sa fiche (numéro de suivi).</p>
          </Card>
        </div>
      )}
    </>
  );
});
