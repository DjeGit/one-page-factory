#!/usr/bin/env node
// Relève, par l'API officielle AliExpress, la commission de chaque produit de la sélection (trend_candidates.source = 'selection').
//   node --env-file=.env.local scripts/aliexpress/commission-selection.mjs                 (simulation : affiche les taux, n'écrit rien)
//   node --env-file=.env.local scripts/aliexpress/commission-selection.mjs --apply         (enregistre commission_fr)
//   node --env-file=.env.local scripts/aliexpress/commission-selection.mjs --category drone [--limit 5]
// Les produits « Amazon seulement » (sans identifiant AliExpress) sont ignorés. À relancer quand tu veux rafraîchir les taux.
import { createClient } from '@supabase/supabase-js';
import { getProductForMarket } from './api.mjs';
import { planCommission } from './commission.mjs';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const category = arg('--category');
const limit = Number(arg('--limit')) || 500;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY absentes (lancer avec --env-file=.env.local)');
  process.exit(1);
}
const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

let q = sb.from('trend_candidates').select('id, category_slug, name, aliexpress_id, price_fr, commission_fr, is_vedette')
  .eq('source', 'selection').not('aliexpress_id', 'is', null).order('category_slug').order('is_vedette', { ascending: false }).limit(limit);
if (category) q = q.eq('category_slug', category);
const { data: rows, error } = await q;
if (error) { console.error(error.message); process.exit(1); }
console.log(`${apply ? 'ENREGISTREMENT' : 'SIMULATION'} — ${rows.length} produit(s) avec annonce AliExpress\n`);

let ok = 0, problems = 0;
for (const c of rows) {
  try {
    const detail = await getProductForMarket(c.aliexpress_id, 'fr');
    const plan = planCommission(c, detail);
    const label = `${c.is_vedette ? '★ ' : ''}${c.category_slug} · ${c.name.slice(0, 48)}`;
    if (plan.action === 'update') {
      ok++;
      console.log(`OK  ${label} — commission ${(plan.patch.commission_fr * 100).toFixed(1)} %${plan.warnings.length ? ` (${plan.warnings.join(' ; ')})` : ''}`);
      if (apply) {
        const { error: e } = await sb.from('trend_candidates').update({ ...plan.patch, updated_at: new Date().toISOString() }).eq('id', c.id);
        if (e) throw e;
      }
    } else {
      problems++;
      console.log(`--  ${label} — ${plan.reasons.join(' ; ')}`);
    }
  } catch (e) {
    problems++;
    console.log(`ERR ${c.category_slug} · ${c.name.slice(0, 48)} — ${e.message}`);
  }
  await new Promise((r) => setTimeout(r, 700)); // limite de fréquence de l'API
}
console.log(`\n${ok} taux relevé(s)${apply ? ' et enregistré(s)' : ''}, ${problems} à regarder.`);
