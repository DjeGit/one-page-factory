import type { Metadata } from 'next';
import { withAdminAuth } from '@/app/admin/admin-guard';
import { query } from '@/lib/wcs-db';
import { load } from '@/app/admin/wallcolorstudio/_lib/data';
import { centsToInput, dt, num } from '@/app/admin/wallcolorstudio/_lib/format';
import { MATERIAL_LABEL } from '@/app/admin/wallcolorstudio/_lib/orders';
import { Badge, Card, DbState, Empty, Flash, PageHeader, TableWrap, btnPrimary, btnSecondary, inputCls, labelCls, tdCls, thCls } from '@/app/admin/wallcolorstudio/_components/ui';
import { addRuleAction, createProductAction, saveFormatsAction, saveMaterialsAction, saveProductsAction, saveRulesAction } from './actions';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Produits, formats et prix' };
type Row = Record<string, any>;

async function loadAll() {
  const [materials, formats, rules, products] = await Promise.all([
    query<Row>('select * from public.materials order by sort_order, id'),
    query<Row>('select *, bleed_mm::float as bleed from public.formats order by sort_order, id'),
    query<Row>(`select r.*, f.w_cm, f.h_cm from public.price_rules r left join public.formats f on f.id = r.format_id
                 order by r.material_id, r.kind, f.sort_order nulls last, r.created_at`),
    query<Row>(`select p.*, (select count(*) from public.variants v where v.product_id = p.id) as variants
                  from public.products p order by p.sort_order, p.created_at`),
  ]);
  return { materials, formats, rules, products };
}

const Check = ({ name, on, label }: { name: string; on: boolean; label: string }) => (
  <label className="inline-flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" name={name} defaultChecked={on} className="h-5 w-5 accent-primary-600" />{label}</label>
);

export default withAdminAuth(async function ProductsPage({ searchParams }: { searchParams: { f?: string } }) {
  const r = await load(loadAll);
  return (
    <>
      <PageHeader title="Produits, formats et prix" subtitle="Les prix sont calculés côté serveur à partir de ces règles puis copiés, datés, dans chaque commande : modifier une règle ne change jamais une commande passée." />
      <Flash code={searchParams.f} />
      {r.state !== 'ok' ? <DbState state={r.state} /> : <Content d={r.data} />}
    </>
  );
});

function Content({ d }: { d: Awaited<ReturnType<typeof loadAll>> }) {
  const provisional = d.rules.filter((x) => x.active && x.is_provisional).length;
  return (
    <div className="space-y-8">
      {provisional > 0 ? (
        <div role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
          <strong>{provisional} règle(s) de prix PROVISOIRE(S).</strong> Ces prix viennent du plan de départ, pas d&apos;un coût de revient calculé.
          Décochez « Provisoire » une fois le prix validé.
        </div>
      ) : null}

      <Card title="Règles de prix" id="prix">
        {d.rules.length === 0 ? <Empty>Aucune règle. Appliquez supabase/seed.sql ou ajoutez-en ci-dessous.</Empty> : (
          <form action={saveRulesAction}>
            <TableWrap>
              <thead><tr><th className={thCls}>Type</th><th className={thCls}>Matière</th><th className={thCls}>Format / option</th><th className={thCls}>Prix TTC (€)</th><th className={thCls}>Provisoire</th><th className={thCls}>Active</th><th className={thCls}>Modifiée</th></tr></thead>
              <tbody className="divide-y divide-gray-200">
                {d.rules.map((x) => (
                  <tr key={x.id}>
                    <td className={tdCls}><input type="hidden" name="rule_id" value={x.id} />{x.kind === 'base' ? 'Base' : 'Supplément'}</td>
                    <td className={tdCls}>{MATERIAL_LABEL[x.material_id] ?? x.material_id}</td>
                    <td className={tdCls}>{x.format_id ? `${x.format_id} cm` : '—'}{x.finish ? ` · ${x.finish}` : ''}{x.hanging ? ` · ${x.hanging}` : ''}{x.option_key ? ` · ${x.option_key}` : ''}</td>
                    <td className={tdCls}><label className="sr-only" htmlFor={`p-${x.id}`}>Prix</label><input id={`p-${x.id}`} name={`price__${x.id}`} defaultValue={centsToInput(x.amount_cents)} inputMode="decimal" required className={`${inputCls} w-28`} /></td>
                    <td className={tdCls}><Check name={`prov__${x.id}`} on={!!x.is_provisional} label="Provisoire" /></td>
                    <td className={tdCls}><Check name={`act__${x.id}`} on={!!x.active} label="Active" /></td>
                    <td className={tdCls}>{dt(x.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <div className="mt-3"><button type="submit" className={btnPrimary}>Enregistrer les prix</button></div>
          </form>
        )}
        <details className="mt-5 rounded-lg border border-gray-200 p-3">
          <summary className="min-h-[44px] cursor-pointer py-2 text-sm font-semibold">Ajouter une règle</summary>
          <form action={addRuleAction} className="mt-3 grid gap-3 sm:grid-cols-3">
            <div><label className={labelCls} htmlFor="kind">Type</label><select id="kind" name="kind" className={inputCls}><option value="base">Base (matière × format)</option><option value="surcharge">Supplément</option></select></div>
            <div><label className={labelCls} htmlFor="material">Matière</label><select id="material" name="material" className={inputCls}>{d.materials.map((m) => <option key={m.id} value={m.id}>{MATERIAL_LABEL[m.id] ?? m.id}</option>)}</select></div>
            <div><label className={labelCls} htmlFor="format">Format (obligatoire pour « Base »)</label><select id="format" name="format" className={inputCls} defaultValue=""><option value="">—</option>{d.formats.map((f) => <option key={f.id} value={f.id}>{f.id} cm</option>)}</select></div>
            <div><label className={labelCls} htmlFor="finish">Finition (supplément)</label><input id="finish" name="finish" maxLength={30} placeholder="gloss, matte" className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="hanging">Accrochage (supplément)</label><input id="hanging" name="hanging" maxLength={30} placeholder="float, standoff, rear_hooks" className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="price">Prix TTC (€)</label><input id="price" name="price" required inputMode="decimal" placeholder="34,90" className={inputCls} /></div>
            <div className="sm:col-span-3"><label className={labelCls} htmlFor="note">Note</label><input id="note" name="note" maxLength={300} className={inputCls} /></div>
            <div className="sm:col-span-3"><button className={btnSecondary} type="submit">Ajouter (créée comme provisoire)</button></div>
          </form>
        </details>
      </Card>

      <Card title="Matières" id="matieres">
        <form action={saveMaterialsAction}>
          <TableWrap>
            <thead><tr><th className={thCls}>Matière</th><th className={thCls}>Finitions</th><th className={thCls}>Accrochages</th><th className={thCls}>Statut</th></tr></thead>
            <tbody className="divide-y divide-gray-200">
              {d.materials.map((m) => (
                <tr key={m.id}>
                  <td className={tdCls}><input type="hidden" name="id" value={m.id} />{m.name_fr}</td>
                  <td className={tdCls}>{(m.finishes as string[]).join(', ')}</td>
                  <td className={tdCls}>{(m.hangings as string[]).join(', ')}</td>
                  <td className={tdCls}><Check name={`act__${m.id}`} on={!!m.active} label="Vendue" /><br /><Check name={`prov__${m.id}`} on={!!m.is_provisional} label="Provisoire" /></td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <div className="mt-3"><button type="submit" className={btnPrimary}>Enregistrer les matières</button></div>
        </form>
      </Card>

      <Card title="Formats" id="formats">
        <form action={saveFormatsAction}>
          <TableWrap>
            <thead><tr><th className={thCls}>Format</th><th className={thCls}>Forme</th><th className={thCls}>Fond perdu (mm)</th><th className={thCls}>Statut</th></tr></thead>
            <tbody className="divide-y divide-gray-200">
              {d.formats.map((f) => (
                <tr key={f.id}>
                  <td className={tdCls}><input type="hidden" name="id" value={f.id} />{f.id} cm</td>
                  <td className={tdCls}>{f.shape === 'square' ? 'Carré' : f.shape === 'panoramic' ? 'Panoramique' : 'Portrait / paysage'}</td>
                  <td className={tdCls}><label className="sr-only" htmlFor={`b-${f.id}`}>Fond perdu</label><input id={`b-${f.id}`} name={`bleed__${f.id}`} defaultValue={String(f.bleed).replace('.', ',')} inputMode="decimal" className={`${inputCls} w-24`} /></td>
                  <td className={tdCls}><Check name={`act__${f.id}`} on={!!f.active} label="Proposé" /><br /><Check name={`prov__${f.id}`} on={!!f.is_provisional} label="Provisoire" /></td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <div className="mt-3"><button type="submit" className={btnPrimary}>Enregistrer les formats</button></div>
        </form>
      </Card>

      <Card title="Produits (fiches)" id="produits">
        {d.products.length === 0 ? <Empty>Aucun produit.</Empty> : (
          <form action={saveProductsAction}>
            <TableWrap>
              <thead><tr><th className={thCls}>Produit</th><th className={thCls}>Type</th><th className={thCls}>Matière</th><th className={thCls}>Variantes</th><th className={thCls}>En ligne</th></tr></thead>
              <tbody className="divide-y divide-gray-200">
                {d.products.map((p) => (
                  <tr key={p.id}>
                    <td className={tdCls}><input type="hidden" name="id" value={p.id} />{p.name_fr}{p.sample ? <> <Badge tone="warn">exemple</Badge></> : null}<span className="block text-xs text-gray-500">{p.slug}</span></td>
                    <td className={tdCls}>{p.kind}</td>
                    <td className={tdCls}>{p.material_id ? MATERIAL_LABEL[p.material_id] ?? p.material_id : '—'}</td>
                    <td className={tdCls}>{num(p.variants)}</td>
                    <td className={tdCls}><Check name={`act__${p.id}`} on={!!p.active} label="Visible" /></td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <div className="mt-3"><button type="submit" className={btnPrimary}>Enregistrer la visibilité</button></div>
          </form>
        )}
        <details className="mt-5 rounded-lg border border-gray-200 p-3">
          <summary className="min-h-[44px] cursor-pointer py-2 text-sm font-semibold">Créer un produit (masqué par défaut)</summary>
          <form action={createProductAction} className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><label className={labelCls} htmlFor="pslug">Identifiant d&apos;URL</label><input id="pslug" name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="pkind">Type</label><select id="pkind" name="kind" className={inputCls}><option value="blank_config">Support à personnaliser</option><option value="catalog_artwork">Œuvre du catalogue</option><option value="pack">Pack</option><option value="gift_card">Carte-cadeau</option></select></div>
            <div><label className={labelCls} htmlFor="pmat">Matière</label><select id="pmat" name="material" className={inputCls} defaultValue=""><option value="">—</option>{d.materials.map((m) => <option key={m.id} value={m.id}>{m.name_fr}</option>)}</select></div>
            <div><label className={labelCls} htmlFor="pnes">Nom (espagnol)</label><input id="pnes" name="name_es" required maxLength={160} className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="pnfr">Nom (français)</label><input id="pnfr" name="name_fr" required maxLength={160} className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="pnen">Nom (anglais)</label><input id="pnen" name="name_en" required maxLength={160} className={inputCls} /></div>
            <div className="sm:col-span-2"><button className={btnSecondary} type="submit">Créer</button></div>
          </form>
          <p className="mt-2 text-xs text-gray-500">La gestion des variantes (SKU, format, finition) n&apos;est pas encore dans l&apos;interface.</p>
        </details>
      </Card>
    </div>
  );
}
