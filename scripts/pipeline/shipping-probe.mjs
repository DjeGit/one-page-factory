// Lecture automatique de la livraison d'un produit AliExpress, par marché, AVANT toute mise en ligne.
// L'API AliExpress n'indique ni la livraison gratuite ni si le produit est livrable dans un pays : seule la page produit le dit,
// dans le bloc « Service commitment » (« Free shipping », « Free shipping over 10,00€ », « Shipping: 4,99€ »…), pour le pays
// de livraison choisi. On ouvre donc la page avec un navigateur sans écran (Playwright) réglé sur le pays du marché.
//
// Résultat d'une lecture : { status, evidence }
//   'free'        livraison gratuite sans condition            → fiche : « Livraison gratuite » cochée
//   'paid'        livraison payante, ou gratuite seulement dès X € (« Free shipping over 10 € ») → non cochée
//   'unavailable' le produit ne peut pas être livré dans ce pays → la fiche de ce marché ne doit pas être publiée
//   'blocked'     AliExpress demande une vérification (captcha) ou refuse la page → on ne conclut rien, on réessaie plus tard
//   'unknown'     page lue mais aucune mention de livraison trouvée → on ne conclut rien
//   'error'       page ou navigateur inaccessible (délai, réseau, pays non pris en compte)
// Les 3 derniers ne sont JAMAIS traités comme « gratuite » ni comme « indisponible » : le flux met en attente et prévient.
//
// Essai à la main (sans écriture) :  node scripts/pipeline/shipping-probe.mjs <id> [fr|es|uk]

/** Pays de livraison de chaque marché (cookie AliExpress `aep_usuc_f`) : région, devise, langue (anglais, pour des mots stables). */
export const PROFILE = {
  fr: { region: 'FR', currency: 'EUR', timezone: 'Europe/Paris' },
  es: { region: 'ES', currency: 'EUR', timezone: 'Europe/Madrid' },
  uk: { region: 'GB', currency: 'GBP', timezone: 'Europe/London' },
};

const BLOCKED = /need to check if you are a robot|unusual traffic|verify you are (a )?human|slide to verify|captcha|access denied|punish/i;
const UNAVAILABLE = /unavailable in your location|can'?t be shipped|cannot be shipped|not available in your (region|country)|does not ship to|doesn'?t ship to/i;
const FREE_OVER = /free (shipping|delivery)\s*(over|on orders|for orders|from|above)\b/i;
const FREE = /free (shipping|delivery)/i;
const PAID = /shipping:\s*(?:[£€$]\s*[0-9][0-9.,]*|[0-9][0-9.,]*\s*(?:[£€$]|EUR|GBP))/i;

/**
 * Texte d'une page produit → verdict. Le bloc « Service / AliExpress commitment » prime (c'est ce que voit l'acheteur) ;
 * à défaut, la 1re mention de livraison de la page.
 * @param {string} text  texte visible de la page
 * @param {{url?: string}} [opts]
 */
export function classifyShippingText(text, { url = '' } = {}) {
  const t = String(text || '');
  if (/\/punish|_____tmd_____|\/login\b/i.test(url) || BLOCKED.test(t.slice(0, 4000))) return { status: 'blocked', evidence: 'vérification AliExpress (captcha) ou page refusée' };
  if (!t.trim()) return { status: 'error', evidence: 'page vide' };
  if (UNAVAILABLE.test(t)) return { status: 'unavailable', evidence: (t.match(UNAVAILABLE) || [''])[0] };
  const block = (t.match(/(?:Service|AliExpress) commitment\s*([\s\S]{0,120})/i) || [])[1];
  const zone = block ? block.replace(/\s+/g, ' ').trim() : '';
  for (const s of [zone, t]) {
    if (!s) continue;
    if (FREE_OVER.test(s)) return { status: 'paid', evidence: (s.match(/free (shipping|delivery)[^.\n]{0,40}/i) || [''])[0].trim() };
    if (FREE.test(s)) return { status: 'free', evidence: (s.match(/free (shipping|delivery)[^.\n]{0,30}/i) || [''])[0].trim() };
    if (PAID.test(s)) return { status: 'paid', evidence: (s.match(PAID) || [''])[0].trim() };
  }
  return { status: 'unknown', evidence: 'aucune mention de livraison sur la page' };
}

/** Devise affichée dans l'en-tête de la page (« …/EN/EUR »), pour vérifier que le pays de livraison demandé a bien été pris en compte. */
export function headerCurrency(text) {
  return ((String(text || '').slice(0, 6000).match(/\b(EUR|GBP|USD|CAD|CHF|PLN|SEK)\b/) || [])[1]) || null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Lecteur de pages : un seul navigateur pour tout le passage, un contexte par marché, une pause entre deux pages.
 * `launch` (injectable pour les tests) renvoie un navigateur compatible Playwright.
 * @returns {{ probe:(itemId:string, market:string)=>Promise<{status:string, evidence:string}>, close:()=>Promise<void> }}
 */
export function createShippingProbe({ launch, timeoutMs = 25000, pauseMs = [1500, 3500], log = () => {} } = {}) {
  let browser = null;
  const contexts = {};
  const open = async () => {
    if (browser) return browser;
    if (launch) browser = await launch();
    else {
      const { chromium } = await import('playwright');
      browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    }
    return browser;
  };
  const contextFor = async (market) => {
    if (contexts[market]) return contexts[market];
    const prof = PROFILE[market];
    if (!prof) throw new Error(`marché inconnu : ${market}`);
    const b = await open();
    const ctx = await b.newContext({
      locale: 'en-GB', timezoneId: prof.timezone, viewport: { width: 1400, height: 900 },
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
    });
    await ctx.addCookies([{ name: 'aep_usuc_f', value: `site=glo&c_tp=${prof.currency}&region=${prof.region}&b_locale=en_US`, domain: '.aliexpress.com', path: '/' }]);
    contexts[market] = ctx;
    return ctx;
  };
  let last = 0;
  return {
    async probe(itemId, market) {
      const wait = pauseMs[0] + Math.random() * (pauseMs[1] - pauseMs[0]) - (Date.now() - last);
      if (last && wait > 0) await sleep(wait);
      let page;
      try {
        page = await (await contextFor(market)).newPage();
        await page.goto(`https://www.aliexpress.com/item/${itemId}.html`, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
        // On attend que le bloc livraison apparaisse (ou un refus / une indisponibilité), au plus ~15 s.
        let text = '';
        for (let i = 0; i < 30; i++) {
          text = await page.evaluate(() => document.body?.innerText || '');
          if (BLOCKED.test(text.slice(0, 4000)) || UNAVAILABLE.test(text) || /(Service|AliExpress) commitment/i.test(text)) break;
          await sleep(500);
        }
        const verdict = classifyShippingText(text, { url: page.url() });
        const cur = headerCurrency(text);
        if (verdict.status === 'free' || verdict.status === 'paid' || verdict.status === 'unavailable') {
          const want = PROFILE[market].currency;
          if (cur && cur !== want) return { status: 'error', evidence: `pays de livraison non pris en compte (devise ${cur} au lieu de ${want})` };
        }
        return verdict;
      } catch (e) {
        log(`  (lecture ${market.toUpperCase()} ${itemId} : ${e.message})`);
        return { status: 'error', evidence: `page inaccessible : ${String(e.message).split('\n')[0]}` };
      } finally {
        last = Date.now();
        if (page) await page.close().catch(() => {});
      }
    },
    async close() {
      for (const c of Object.values(contexts)) await c.close().catch(() => {});
      if (browser) await browser.close().catch(() => {});
      browser = null;
    },
  };
}

/** Outil du worker : `d.shipping(itemId, market)` ; absent si le contrôle est coupé (PIPELINE_SHIPPING=off) ou Playwright non installé. */
export async function makeShippingDep({ log = () => {}, env = process.env } = {}) {
  if (/^(off|0|false|non)$/i.test(env.PIPELINE_SHIPPING || '')) {
    log('(contrôle de la livraison avant publication : coupé par PIPELINE_SHIPPING=off)');
    return null;
  }
  try {
    await import('playwright');
  } catch {
    log('⚠ Contrôle de la livraison inactif : Playwright n’est pas installé (npm install, puis npx playwright install --with-deps chromium).');
    return null;
  }
  const probe = createShippingProbe({ log });
  const fn = (itemId, market) => probe.probe(itemId, market);
  fn.close = () => probe.close();
  return fn;
}

import { fileURLToPath } from 'node:url';
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [id, market = 'fr'] = process.argv.slice(2);
  if (!/^\d{6,}$/.test(id || '')) {
    console.log('Usage : node scripts/pipeline/shipping-probe.mjs <id AliExpress> [fr|es|uk]');
    process.exit(1);
  }
  const p = createShippingProbe({ log: (m) => console.log(m) });
  p.probe(id, market).then((r) => console.log(`${id} ${market.toUpperCase()} → ${r.status} (${r.evidence})`)).finally(() => p.close());
}
