#!/usr/bin/env node
// Relevé « livraison gratuite » : AliExpress n'indique pas la livraison dans son API, elle n'est lisible que sur la page
// produit (selon le pays de livraison). Le relevé se fait donc pendant la recherche de la semaine, une fois pour toutes :
//   1) lister les produits de la semaine et leurs pages à regarder :
//        node --env-file=.env.local scripts/pipeline/shipping.mjs list [--week 2026-11-02] [--missing]
//   2) enregistrer ce qui a été relevé (1 = livraison gratuite, 0 = payante, ? = pas relevé), en une seule commande :
//        node --env-file=.env.local scripts/pipeline/shipping.mjs apply 1005007345056908=fr:1,es:1,uk:0 1005010428515910=fr:0,es:0
//   3) contrôle de TOUTES les fiches (tous marchés, en ligne ou brouillon) dont la livraison n'a jamais été relevée :
//        node --env-file=.env.local scripts/pipeline/shipping.mjs audit
//      → même format que « list » : une ligne « id=fr:?,es:?,uk:? » à compléter puis à passer à « apply ».
//   4) relevé AUTOMATIQUE de toutes les fiches de l'audit (lit la page AliExpress de chaque marché avec un navigateur sans écran) :
//        node --env-file=.env.local scripts/pipeline/shipping.mjs auto [--limit 10] [--dry-run] [--unpublish]
//      → enregistre ce qui est lisible (comme « apply »), signale les produits non livrables dans un marché, et avec --unpublish
//        met ces fiches hors ligne. Les pages illisibles (captcha) sont listées et laissées « à relever ». (Le worker fait déjà
//        cette lecture avant chaque publication : cette commande sert à rattraper les fiches anciennes.)
//      → écrit « Oui » / « Non » dans la page Tendance de la semaine (trend_candidates.free_shipping_*), que le worker
//        reprend pour créer les fiches, et met aussi à jour les fiches déjà créées pour ce produit.
//        (--candidates-only : ne touche pas aux fiches existantes)

import { fileURLToPath } from 'node:url';
import { MARKETS, isUkUnavailable, itemIdFor } from './offers.mjs';
import { shippingState } from './gates.mjs';

export { MARKETS };

export const shippingUrl = (id) => `https://www.aliexpress.com/item/${id}.html`;

const has = (v) => v != null && String(v).trim() !== '';

/** `1005007345056908=fr:1,es:0,uk:?` → { id, values: { fr: true, es: false } } (les « ? » sont ignorés). */
export function parseEntry(arg) {
  const m = String(arg || '').trim().match(/^(\d{6,})=(.+)$/);
  if (!m) throw new Error(`Entrée illisible : « ${arg} » (attendu : 1005007345056908=fr:1,es:0,uk:1)`);
  const values = {};
  for (const part of m[2].split(',')) {
    const p = part.trim().match(/^(fr|es|uk):\s*([01?])$/i);
    if (!p) throw new Error(`Pays ou valeur illisible dans « ${arg} » : « ${part.trim()} » (attendu fr:1, es:0, uk:?)`);
    if (p[2] === '?') continue;
    values[p[1].toLowerCase()] = p[2] === '1';
  }
  if (!Object.keys(values).length) throw new Error(`Aucune valeur relevée dans « ${arg} »`);
  return { id: m[1], values };
}

export const label = (b) => (b ? 'Oui' : 'Non');

/** Produits d'une semaine (la dernière par défaut) avec, pour chaque pays, la page à ouvrir et la valeur déjà connue. */
export async function listShipping(sb, { week, missingOnly = false } = {}) {
  let w = week;
  if (!w) {
    const { data, error } = await sb.from('trend_candidates').select('week').order('week', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    if (!data) return { week: null, rows: [] };
    w = data.week;
  }
  const { data, error } = await sb.from('trend_candidates').select('*').eq('week', w).order('created_at');
  if (error) throw error;
  const rows = [];
  for (const c of data || []) {
    const markets = MARKETS.filter((m) => !(m === 'uk' && isUkUnavailable(c))).map((m) => ({
      market: m, itemId: itemIdFor(c, m), url: shippingUrl(itemIdFor(c, m)), current: has(c[`free_shipping_${m}`]) ? String(c[`free_shipping_${m}`]) : null,
    }));
    if (missingOnly && markets.every((x) => x.current)) continue;
    rows.push({ id: c.id, aliexpressId: c.aliexpress_id, name: c.name, decision: c.decision ?? null, status: c.status ?? null, markets });
  }
  return { week: w, rows };
}

/**
 * Fiches (tous marchés) dont la livraison gratuite n'est pas établie : la colonne products.free_shipping vaut « faux » par
 * défaut, donc « faux » seul ne dit pas « payante ». Une fiche est réputée relevée si elle est gratuite, ou si Tendance
 * (trend_candidates) porte un « Non » pour ce marché. Les produits sans identifiant AliExpress sont listés à part.
 */
export async function auditShipping(sb) {
  const [{ data: products, error: e1 }, { data: cands, error: e2 }] = await Promise.all([
    sb.from('products').select('id, slug, name, market, aliexpress_id, active, free_shipping').order('created_at'),
    sb.from('trend_candidates').select('aliexpress_id, week, url_fr, url_es, url_uk, free_shipping_fr, free_shipping_es, free_shipping_uk'),
  ]);
  if (e1) throw e1;
  if (e2) throw e2;
  const latest = [...(cands || [])].sort((a, b) => String(b.week).localeCompare(String(a.week)));
  const groups = new Map();
  const noId = [];
  let total = 0;
  for (const p of products || []) {
    if (!MARKETS.includes(p.market)) continue;
    total++;
    if (!has(p.aliexpress_id)) { noId.push(p); continue; }
    const c = latest.find((x) => itemIdFor(x, p.market) === p.aliexpress_id || x.aliexpress_id === p.aliexpress_id);
    if (shippingState(c ? c[`free_shipping_${p.market}`] : null, p.free_shipping) !== 'unknown') continue;
    const g = groups.get(p.aliexpress_id) || { aliexpressId: p.aliexpress_id, name: p.name, markets: [] };
    g.markets.push({ market: p.market, slug: p.slug, active: p.active === true, url: shippingUrl(p.aliexpress_id) });
    groups.set(p.aliexpress_id, g);
  }
  const order = (m) => MARKETS.indexOf(m);
  const rows = [...groups.values()].map((g) => ({ ...g, markets: g.markets.sort((a, b) => order(a.market) - order(b.market)) }));
  return { total, rows, noId };
}

export function formatAudit({ total, rows, noId }) {
  const out = [`Contrôle de la livraison gratuite : ${total} fiche(s) (tous marchés), ${rows.reduce((n, r) => n + r.markets.length, 0)} à relever sur ${rows.length} produit(s).`];
  for (const r of rows) {
    out.push(`\n${r.aliexpressId} — ${r.name}`);
    for (const m of r.markets) out.push(`   ${m.market.toUpperCase()} (${m.active ? 'en ligne' : 'brouillon'}) : ${m.url}`);
    out.push(`   → ${r.aliexpressId}=${r.markets.map((m) => `${m.market}:?`).join(',')}`);
  }
  if (noId.length) {
    out.push(`\n${noId.length} fiche(s) sans identifiant AliExpress (à contrôler à la main dans l'admin) :`);
    for (const p of noId) out.push(`   ${String(p.market).toUpperCase()} — ${p.name} (${p.slug})`);
  }
  if (!rows.length && !noId.length) out.push('Tout est relevé.');
  return out.join('\n');
}

export function formatList({ week, rows }) {
  if (!rows.length) return week ? `Semaine ${week} : rien à relever.` : 'Aucune semaine trouvée dans Tendance de la semaine.';
  const out = [`Semaine ${week} — ${rows.length} produit(s) à relever (livraison gratuite ? 1 = oui, 0 = non)`, 'Sur chaque page, choisis d’abord le pays de livraison (FR, ES ou Royaume-Uni) : la livraison affichée dépend du pays.\n'];
  for (const r of rows) {
    out.push(`${r.aliexpressId} — ${r.name}${r.decision ? ` [décision : ${r.decision}]` : ''}`);
    for (const m of r.markets) out.push(`   ${m.market.toUpperCase()} : ${m.url}   (actuel : ${m.current ?? 'non relevé'})`);
    out.push(`   → ${r.aliexpressId}=${r.markets.map((m) => `${m.market}:?`).join(',')}`);
  }
  return out.join('\n');
}

/**
 * Enregistre le relevé. Retourne un compte rendu par produit.
 * @param {{id:string, values:Record<string,boolean>}[]} entries
 */
export async function applyShipping(sb, entries, { updateProducts = true, log = () => {} } = {}) {
  const report = [];
  for (const e of entries) {
    const { data: rows, error } = await sb.from('trend_candidates').select('*').eq('aliexpress_id', e.id);
    if (error) throw error;
    if (!rows?.length) {
      // Fiche ancienne, absente de Tendance : on met à jour directement les fiches de ce produit.
      let direct = 0;
      if (updateProducts) {
        for (const [m, v] of Object.entries(e.values)) {
          const { data: hit, error: pErr } = await sb.from('products').update({ free_shipping: v }).eq('aliexpress_id', e.id).eq('market', m).select('id');
          if (pErr) throw pErr;
          direct += hit?.length || 0;
        }
      }
      if (!direct) {
        log(`✗ ${e.id} : produit introuvable (ni dans Tendance, ni dans les fiches)`);
        report.push({ id: e.id, found: false, candidates: 0, products: 0 });
      } else {
        log(`✓ ${e.id} : ${Object.entries(e.values).map(([m, v]) => `${m.toUpperCase()} ${label(v)}`).join(', ')} (${direct} fiche(s) mise(s) à jour, absent de Tendance)`);
        report.push({ id: e.id, found: true, candidates: 0, products: direct });
      }
      continue;
    }
    const patch = { updated_at: new Date().toISOString() };
    for (const [m, v] of Object.entries(e.values)) patch[`free_shipping_${m}`] = label(v);
    for (const c of rows) {
      const { error: upErr } = await sb.from('trend_candidates').update(patch).eq('id', c.id);
      if (upErr) throw upErr;
    }
    let products = 0;
    if (updateProducts) {
      // La semaine la plus récente fait foi pour l'annonce (le UK a parfois sa propre annonce d'une semaine à l'autre).
      const latest = [...rows].sort((a, b) => String(b.week).localeCompare(String(a.week)))[0];
      for (const [m, v] of Object.entries(e.values)) {
        const itemId = itemIdFor(latest, m);
        const { data: hit, error: pErr } = await sb.from('products').update({ free_shipping: v }).eq('aliexpress_id', itemId).eq('market', m).select('id');
        if (pErr) throw pErr;
        products += hit?.length || 0;
      }
    }
    log(`✓ ${e.id} — ${rows[0].name} : ${Object.entries(e.values).map(([m, v]) => `${m.toUpperCase()} ${label(v)}`).join(', ')}${updateProducts ? ` (${products} fiche(s) mise(s) à jour)` : ''}`);
    report.push({ id: e.id, found: true, candidates: rows.length, products });
  }
  return report;
}

/**
 * Relevé automatique des fiches de l'audit. `probe(itemId, market)` → { status: 'free'|'paid'|'unavailable'|'blocked'|'unknown'|'error', evidence }.
 * Seuls « free » et « paid » sont enregistrés ; « unavailable » est rapporté (et mis hors ligne avec `unpublish`) ; le reste reste à relever.
 */
export async function autoShipping(sb, { probe, limit, dryRun = false, unpublish = false, log = () => {} } = {}) {
  const audit = await auditShipping(sb);
  const rows = limit ? audit.rows.slice(0, limit) : audit.rows;
  const entries = [];
  const unavailable = [];
  const unresolved = [];
  for (const r of rows) {
    const values = {};
    for (const m of r.markets) {
      const res = await probe(r.aliexpressId, m.market);
      log(`${r.aliexpressId} ${m.market.toUpperCase()} (${m.active ? 'en ligne' : 'brouillon'}) → ${res.status}${res.evidence ? ` (${res.evidence})` : ''}`);
      if (res.status === 'free') values[m.market] = true;
      else if (res.status === 'paid') values[m.market] = false;
      else if (res.status === 'unavailable') unavailable.push({ id: r.aliexpressId, name: r.name, market: m.market, active: m.active });
      else unresolved.push({ id: r.aliexpressId, name: r.name, market: m.market, status: res.status });
    }
    if (Object.keys(values).length) entries.push({ id: r.aliexpressId, values });
  }
  let unpublished = 0;
  if (!dryRun) {
    if (entries.length) await applyShipping(sb, entries, { log });
    if (unpublish) {
      for (const u of unavailable.filter((x) => x.active)) {
        const { data, error } = await sb.from('products').update({ active: false }).eq('aliexpress_id', u.id).eq('market', u.market).eq('active', true).select('id');
        if (error) throw error;
        unpublished += data?.length || 0;
      }
    }
  }
  return { checked: rows.length, remaining: audit.rows.length - rows.length, entries, unavailable, unresolved, unpublished };
}

export function formatAuto(r, { dryRun = false, unpublish = false } = {}) {
  const out = [`Relevé automatique${dryRun ? ' (simulation : rien n’est enregistré)' : ''} : ${r.checked} produit(s) lu(s), ${r.entries.reduce((n, e) => n + Object.keys(e.values).length, 0)} marché(s) relevé(s).`];
  if (r.unavailable.length) {
    out.push(`\nNon livrables dans le marché (${r.unavailable.length}) :`);
    for (const u of r.unavailable) out.push(`   ${u.id} ${u.market.toUpperCase()} (${u.active ? 'EN LIGNE' : 'brouillon'}) — ${u.name}`);
    if (!unpublish && r.unavailable.some((u) => u.active)) out.push('   → relance avec --unpublish pour mettre hors ligne celles qui sont en ligne.');
    if (unpublish && !dryRun) out.push(`   → ${r.unpublished} fiche(s) mise(s) hors ligne.`);
  }
  if (r.unresolved.length) {
    out.push(`\nPage illisible (captcha, page vide…) — laissé « à relever » (${r.unresolved.length}) :`);
    for (const u of r.unresolved) out.push(`   ${u.id} ${u.market.toUpperCase()} — ${u.status}`);
  }
  if (r.remaining > 0) out.push(`\n${r.remaining} produit(s) restent à lire (limite --limit) : relance la commande.`);
  return out.join('\n');
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!['list', 'apply', 'audit', 'auto'].includes(cmd)) {
    console.log('Usage :\n  shipping.mjs list [--week AAAA-MM-JJ] [--missing]\n  shipping.mjs audit\n  shipping.mjs auto [--limit N] [--dry-run] [--unpublish]\n  shipping.mjs apply <id>=fr:1,es:0,uk:? [...] [--candidates-only]');
    process.exit(1);
  }
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY absentes (lancer avec --env-file=.env.local)');
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  if (cmd === 'auto') {
    const i = rest.indexOf('--limit');
    const limit = i >= 0 ? Math.floor(Number(rest[i + 1])) : undefined;
    if (i >= 0 && !(limit > 0)) throw new Error('--limit attend un nombre (ex. --limit 10)');
    const { createShippingProbe } = await import('./shipping-probe.mjs');
    const probe = createShippingProbe({ log: (m) => console.log(m) });
    try {
      const opts = { dryRun: rest.includes('--dry-run'), unpublish: rest.includes('--unpublish') };
      const r = await autoShipping(sb, { probe: (id, m) => probe.probe(id, m), limit, ...opts, log: (m) => console.log(m) });
      console.log(`\n${formatAuto(r, opts)}`);
    } finally {
      await probe.close();
    }
    return;
  }
  if (cmd === 'audit') {
    console.log(formatAudit(await auditShipping(sb)));
    return;
  }
  if (cmd === 'list') {
    const i = rest.indexOf('--week');
    if (i >= 0 && !/^\d{4}-\d{2}-\d{2}$/.test(rest[i + 1] || '')) throw new Error('--week attend une date AAAA-MM-JJ (le lundi de la semaine, ex. 2026-11-02)');
    console.log(formatList(await listShipping(sb, { week: i >= 0 ? rest[i + 1] : undefined, missingOnly: rest.includes('--missing') })));
    return;
  }
  const entries = rest.filter((a) => !a.startsWith('--')).map(parseEntry);
  if (!entries.length) throw new Error('Rien à enregistrer (exemple : 1005007345056908=fr:1,es:1,uk:0)');
  const report = await applyShipping(sb, entries, { updateProducts: !rest.includes('--candidates-only'), log: (m) => console.log(m) });
  if (report.some((r) => !r.found)) process.exitCode = 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e.message || e);
    process.exit(1);
  });
}
