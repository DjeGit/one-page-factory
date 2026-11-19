import type { Metadata } from 'next';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import { dt, num } from '@/app/admin/wallcolorstudio/_lib/format';
import { Badge, Card, DbState, Empty, Flash, PageHeader, TableWrap, btnPrimary, btnSecondary, inputCls, labelCls, tdCls, thCls } from '@/app/admin/wallcolorstudio/_components/ui';
import { createStockItemAction, recordMovementAction, saveThresholdsAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Stock' };
const CAT: Record<string, string> = { substrate: 'Support', ink: 'Encre', paper: 'Papier de transfert', vinyl: 'Vinyle', resin: 'Résine', packaging: 'Emballage', hardware: 'Accrochage', other: 'Autre' };
const REASON: Record<string, string> = { purchase: 'Achat / réception (+)', consumption: 'Consommation (−)', adjustment: 'Ajustement', waste: 'Casse / perte (−)', return: 'Retour (+)', inventory: 'Inventaire' };
const fmt = (n: unknown) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(num(n));

export default withAdminAuth(async function StockPage({ searchParams }: { searchParams: { f?: string } }) {
  const r = await load(async () => ({
    items: await query<Record<string, any>>('select * from public.stock_items order by active desc, (quantity_on_hand <= reorder_threshold) desc, name'),
    moves: await query<Record<string, any>>(`select m.*, i.name, i.unit from public.stock_movements m join public.stock_items i on i.id = m.stock_item_id order by m.created_at desc limit 15`),
  }));
  return (
    <>
      <PageHeader title="Stock" subtitle="Consommables de l'atelier. Une alerte apparaît quand la quantité passe sous le seuil ; une quantité négative signale un oubli d'entrée." />
      <Flash code={searchParams.f} />
      {r.state !== 'ok' ? <DbState state={r.state} /> : (
        <div className="space-y-6">
          <Card title="Articles">
            {r.data.items.length === 0 ? <Empty>Aucun article. Créez-en un ci-dessous.</Empty> : (
              <form action={saveThresholdsAction}>
                <TableWrap>
                  <thead><tr><th className={thCls}>Article</th><th className={thCls}>Catégorie</th><th className={thCls}>En stock</th><th className={thCls}>Seuil d&apos;alerte</th><th className={thCls}>État</th><th className={thCls}>Actif</th></tr></thead>
                  <tbody className="divide-y divide-gray-200">
                    {r.data.items.map((i) => {
                      const q = num(i.quantity_on_hand), t = num(i.reorder_threshold);
                      const neg = q < 0, low = !neg && t > 0 && q <= t;
                      return (
                        <tr key={i.id}>
                          <td className={tdCls}><input type="hidden" name="id" value={i.id} />{i.name}<span className="block text-xs text-gray-500">{i.sku}{i.supplier ? ` · ${i.supplier}` : ''}</span></td>
                          <td className={tdCls}>{CAT[i.category] ?? i.category}</td>
                          <td className={tdCls}>{fmt(q)} {i.unit}</td>
                          <td className={tdCls}><label className="sr-only" htmlFor={`t-${i.id}`}>Seuil</label><input id={`t-${i.id}`} name={`t__${i.id}`} defaultValue={String(t).replace('.', ',')} inputMode="decimal" className={`${inputCls} w-28`} /></td>
                          <td className={tdCls}>{neg ? <Badge tone="bad">Négatif</Badge> : low ? <Badge tone="warn">Sous le seuil</Badge> : <Badge tone="ok">OK</Badge>}</td>
                          <td className={tdCls}><label className="inline-flex min-h-[44px] items-center"><input type="checkbox" name={`act__${i.id}`} defaultChecked={i.active} className="h-5 w-5 accent-primary-600" /><span className="sr-only">Actif</span></label></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </TableWrap>
                <div className="mt-3"><button className={btnPrimary} type="submit">Enregistrer les seuils</button></div>
              </form>
            )}
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Enregistrer un mouvement">
              {r.data.items.length === 0 ? <p className="text-sm text-gray-500">Créez d&apos;abord un article.</p> : (
                <form action={recordMovementAction} className="space-y-3">
                  <div><label className={labelCls} htmlFor="itemId">Article</label><select id="itemId" name="itemId" className={inputCls}>{r.data.items.filter((i) => i.active).map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}</select></div>
                  <div><label className={labelCls} htmlFor="delta">Quantité (+ entrée, − sortie)</label><input id="delta" name="delta" required inputMode="decimal" placeholder="-2 ou 10" className={inputCls} /></div>
                  <div><label className={labelCls} htmlFor="reason">Motif</label><select id="reason" name="reason" className={inputCls}>{Object.entries(REASON).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                  <div><label className={labelCls} htmlFor="note">Note</label><input id="note" name="note" maxLength={300} className={inputCls} /></div>
                  <button className={btnSecondary} type="submit">Enregistrer le mouvement</button>
                </form>
              )}
            </Card>
            <Card title="Nouvel article">
              <form action={createStockItemAction} className="grid gap-3 sm:grid-cols-2">
                <div><label className={labelCls} htmlFor="sku">Référence</label><input id="sku" name="sku" required maxLength={40} className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="name">Nom</label><input id="name" name="name" required maxLength={160} className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="category">Catégorie</label><select id="category" name="category" className={inputCls}>{Object.entries(CAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
                <div><label className={labelCls} htmlFor="unit">Unité</label><input id="unit" name="unit" required maxLength={20} defaultValue="unité" className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="threshold">Seuil d&apos;alerte</label><input id="threshold" name="threshold" required inputMode="decimal" defaultValue="0" className={inputCls} /></div>
                <div><label className={labelCls} htmlFor="supplier">Fournisseur</label><input id="supplier" name="supplier" maxLength={160} className={inputCls} /></div>
                <div className="sm:col-span-2"><button className={btnSecondary} type="submit">Créer l&apos;article</button></div>
              </form>
            </Card>
          </div>

          <Card title="Derniers mouvements">
            {r.data.moves.length === 0 ? <Empty>Aucun mouvement.</Empty> : (
              <TableWrap><thead><tr><th className={thCls}>Date</th><th className={thCls}>Article</th><th className={thCls}>Variation</th><th className={thCls}>Motif</th><th className={thCls}>Note</th></tr></thead>
                <tbody className="divide-y divide-gray-200">{r.data.moves.map((m) => (
                  <tr key={m.id}><td className={tdCls}>{dt(m.created_at)}</td><td className={tdCls}>{m.name}</td><td className={tdCls}>{num(m.delta) > 0 ? '+' : ''}{fmt(m.delta)} {m.unit}</td><td className={tdCls}>{REASON[m.reason] ?? m.reason}</td><td className={tdCls}>{m.note ?? ''}</td></tr>
                ))}</tbody></TableWrap>
            )}
          </Card>
        </div>
      )}
    </>
  );
});
