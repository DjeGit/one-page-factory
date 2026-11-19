require('dotenv').config({ path: '/var/www/one-page-factory/.env.local', quiet: true });

// Liste blanche des variables d'env transmises au process Next.js par PM2.
// Toute variable présente dans .env.local mais absente d'ici est silencieusement
// ignorée au démarrage — penser à l'ajouter ici en plus de .env.local /
// .env.example à chaque nouvelle intégration.
const ENV_ALLOWLIST = [
  // ─── Core (Supabase + IA) ──────────────────────────────────────────────
  'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY',
  'GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY',
  'AI_PROVIDER', 'ANTHROPIC_TEXT_MODEL', 'ANTHROPIC_VISION_MODEL',

  // ─── Admin & sécurité (Sprint 0) ───────────────────────────────────────
  'ADMIN_SECRET', 'ADMIN_SALT', 'ADMIN_EMAIL',
  'PIPELINE_SECRET', 'INTERNAL_CRON_SECRET',

  // ─── Site & media ───────────────────────────────────────────────────────
  'NEXT_PUBLIC_SITE_URL', 'NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME',
  // Upload d'images (app/api/upload) : absentes de cette liste jusqu'au 17/10,
  // donc l'upload répondait toujours « non configuré » même avec les clés
  // présentes dans .env.local.
  'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET',

  // ─── Pixels du site catalogue (accueil, catalogue) — absents de cette liste
  //     jusqu'au 07/10 : app/page.tsx les lit via process.env mais PM2 ne les
  //     transmettait jamais, donc les pixels du site ne partaient pas ───────
  'SITE_PIXEL_META', 'SITE_PIXEL_TIKTOK', 'SITE_PIXEL_GTM',

  // ─── Sprint 2 : facturation — coordonnées légales de l'émetteur ────────
  'INVOICE_ISSUER_NAME', 'INVOICE_ISSUER_ADDRESS', 'INVOICE_ISSUER_REG_NUMBER',
  'INVOICE_ISSUER_VAT_NUMBER', 'INVOICE_ISSUER_EMAIL',

  // ─── Brevo (capture de leads, ajoutée avant ce sprint mais absente de
  //     cette liste blanche jusqu'ici — donc jamais transmise à Next.js par
  //     PM2 en prod même si présente dans .env.local du serveur, à vérifier) ─
  'BREVO_API_KEY', 'BREVO_LIST_ID', 'BREVO_LIST_ID_FR', 'BREVO_LIST_ID_ES', 'BREVO_LIST_ID_UK',

  // ─── Module nurture email (rapport 18/09, étape 3) ──────────────────────
  'NURTURE_LIST_ID_FR', 'NURTURE_LIST_ID_ES', 'NURTURE_LIST_ID_UK',

  // ─── Sprint 3 : registre d'intégrations — sources de données marché ────
  'KEEPA_API_KEY', 'DATAFORSEO_LOGIN', 'DATAFORSEO_PASSWORD',
  'AMAZON_CREATORS_CREDENTIAL_ID', 'AMAZON_CREATORS_CREDENTIAL_SECRET', 'AMAZON_AFFILIATE_TAG',
  'AWIN_API_TOKEN',
  'RAKUTEN_API_TOKEN', 'RAKUTEN_MERCHANT_ID_FR', 'RAKUTEN_MERCHANT_ID_ES', 'RAKUTEN_MERCHANT_ID_UK',
  'CJ_API_TOKEN', 'CJ_WEBSITE_ID',
  'ALIEXPRESS_APP_KEY', 'ALIEXPRESS_APP_SECRET', 'ALIEXPRESS_TRACKING_ID',
  'SERPAPI_API_KEY', 'JUNGLESCOUT_KEY_NAME', 'JUNGLESCOUT_API_KEY', 'CANOPY_API_KEY',

  // ─── Sprint 3 : registre d'intégrations — canaux de diffusion ──────────
  'POSTIZ_INSTANCE_URL', 'POSTIZ_API_KEY', 'POSTIZ_INTEGRATION_ID', 'AYRSHARE_API_KEY',
  'TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET', 'TIKTOK_REFRESH_TOKEN',
  'META_PAGE_ACCESS_TOKEN', 'META_PAGE_ID',

  // ─── Pipeline Keepa/PostgreSQL autonome (lib/db.ts, lib/keepa.ts,
  //     app/api/sync/*, app/api/scores/*, app/api/track/*) — indépendant
  //     du registre d'intégrations ci-dessus, sa propre clé d'auth
  //     interne (INTERNAL_API_KEY ≠ INTERNAL_CRON_SECRET) et son propre
  //     SERPAPI_KEY (≠ SERPAPI_API_KEY du registre — même service,
  //     variable distincte, historique) ────────────────────────────────
  'DATABASE_URL', 'INTERNAL_API_KEY', 'SERPAPI_KEY',
  'ONESIGNAL_API_KEY', 'ONESIGNAL_APP_ID',
  // ─── Module Wall Color Studio (base et boutique) ───
  'WCS_DATABASE_URL', 'WCS_SHOP_URL', 'WCS_INTERNAL_API_KEY',
];

module.exports = {
  apps: [{
    name: 'opf',
    script: 'node_modules/.bin/next',
    args: 'start -p 3000',
    cwd: '/var/www/one-page-factory',
    // Redémarrage automatique en cas de plantage, avec délai croissant (pas de boucle folle), et horodatage des journaux pm2.
    autorestart: true,
    exp_backoff_restart_delay: 200,
    kill_timeout: 8000,
    time: true,
    env: {
      NODE_ENV: 'production',
      ...Object.fromEntries(
        Object.entries(process.env).filter(([k]) => ENV_ALLOWLIST.includes(k))
      )
    }
  }]
};
