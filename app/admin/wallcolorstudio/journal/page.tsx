import type { Metadata } from 'next';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import { dt } from '@/app/admin/wallcolorstudio/_lib/format';
import { Badge, Card, DbState, Empty, PageHeader, TableWrap, btnGhost, btnPrimary, inputCls, labelCls, tdCls, thCls } from '@/app/admin/wallcolorstudio/_components/ui';
import Link from 'next/link';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Journal' };
type Row = Record<string, any>;

export default withAdminAuth(async function JournalPage({ searchParams }: { searchParams: { q?: string } }) {
  const q = (searchParams.q ?? '').trim().slice(0, 60);
  const r = await load(async () => {
    const [audit, hooks, mails] = await Promise.all([
      query<Row>(
        `select id, actor, action, entity_type, entity_id, after, created_at from public.audit_log
          where ($1::text = '' or action ilike $2 or entity_type ilike $2 or entity_id = $1)
          order by id desc limit 100`,
        [q, `%${q.replace(/[\\%_]/g, (ch) => '\\' + ch)}%`],
      ),
      query<Row>(`select provider, event_id, event_type, received_at, error from public.webhook_events where error is not null order by received_at desc limit 20`),
      query<Row>(`select template, to_email, status, error, created_at from public.email_events where status in ('failed','bounced') order by created_at desc limit 20`),
    ]);
    return { audit, hooks, mails };
  });
  return (
    <>
      <PageHeader title="Journal" subtitle="Qui a changé quoi (lecture seule : le journal ne peut ni être modifié ni effacé), plus les erreurs de paiement et d'e-mail." />
      {r.state !== 'ok' ? <DbState state={r.state} /> : (
        <div className="space-y-6">
          <Card title="Modifications de l'administration">
            <form method="get" className="mb-3 flex flex-wrap items-end gap-2">
              <div><label className={labelCls} htmlFor="q">Filtrer (action, type ou identifiant)</label>
                <input id="q" name="q" defaultValue={q} maxLength={60} placeholder="order.status, refund, features…" className={inputCls} /></div>
              <button className={btnPrimary} type="submit">Filtrer</button>
              {q ? <Link href="/admin/wallcolorstudio/journal" className={btnGhost}>Réinitialiser</Link> : null}
            </form>
            {r.data.audit.length === 0 ? <Empty>Aucune entrée.</Empty> : (
              <TableWrap>
                <thead><tr><th className={thCls}>Date</th><th className={thCls}>Action</th><th className={thCls}>Objet</th><th className={thCls}>Détail</th></tr></thead>
                <tbody className="divide-y divide-gray-200">
                  {r.data.audit.map((a) => (
                    <tr key={a.id}>
                      <td className={tdCls}>{dt(a.created_at)}</td>
                      <td className={tdCls}><Badge>{a.action}</Badge></td>
                      <td className={tdCls}>{a.entity_type}<span className="block break-all text-xs text-gray-500">{a.entity_id}</span></td>
                      <td className={`${tdCls} max-w-md break-words text-xs text-gray-500`}>{a.after ? JSON.stringify(a.after).slice(0, 240) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </Card>
          <Card title="Webhooks de paiement en erreur">
            {r.data.hooks.length === 0 ? <Empty>Aucune erreur.</Empty> : (
              <ul className="divide-y divide-gray-200 text-sm">{r.data.hooks.map((h) => <li key={`${h.provider}-${h.event_id}`} className="py-2">{dt(h.received_at)} · {h.provider} · {h.event_type} · <span className="text-red-700">{String(h.error).slice(0, 200)}</span></li>)}</ul>
            )}
          </Card>
          <Card title="E-mails en échec">
            {r.data.mails.length === 0 ? <Empty>Aucun échec (ou aucun e-mail envoyé : l&apos;envoi n&apos;est pas branché).</Empty> : (
              <ul className="divide-y divide-gray-200 text-sm">{r.data.mails.map((m, i) => <li key={i} className="py-2">{dt(m.created_at)} · {m.template} · {m.to_email} · {m.status}{m.error ? ` · ${String(m.error).slice(0, 160)}` : ''}</li>)}</ul>
            )}
          </Card>
        </div>
      )}
    </>
  );
});
