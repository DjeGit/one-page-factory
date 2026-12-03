import type { Market } from '@/lib/market';

export interface PainPoint {
  emoji: string;
  title: string;
  description: string;
}

export interface Benefit {
  icon: string;
  title: string;
  description: string;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export interface Testimonial {
  name: string;
  location: string;
  rating: number;
  text: string;
  date: string;
  avatar?: string;
}

export interface Category {
  id: string;
  slug: string;
  name_fr: string;
  name_es: string;
  name_uk: string;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
  /** Marchés où la catégorie est visible publiquement (absent avant la migration 20261018). */
  active_markets?: Market[];
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number | null;
  original_price: number | null;
  // Prix affiché par le marchand le jour de la recherche (affiché avec astérisque + mention).
  price_currency?: 'EUR' | 'GBP' | null;
  price_checked_at?: string | null; // date (ISO) du relevé du prix
  free_shipping?: boolean | null;
  // Produit vedette de sa catégorie (le plus gros écart de prix de la sélection) : mis en avant sur le site.
  is_vedette?: boolean | null;
  affiliate_url: string;
  redirect_code: string;
  image_url: string | null;
  // Galerie (06/10) : liste ordonnée, la 1re = couverture = image_url.
  images?: string[];
  active: boolean;

  // AI-generated content
  hero_title: string | null;
  hero_subtitle: string | null;
  pain_points: PainPoint[];
  benefits: Benefit[];
  faq: FAQItem[];
  tiktok_script: string | null;
  testimonials: Testimonial[];

  // SEO
  meta_title: string | null;
  meta_description: string | null;

  // Design Studio
  template_id?: string | null;
  template_config?: Record<string, unknown> | null;

  // Pixels & tracking
  pixel_meta?: string;
  pixel_tiktok?: string;
  pixel_gtm?: string;

  // Multi-URL
  affiliate_url_2?: string;
  affiliate_url_3?: string;

  // Geo pricing
  geo_pricing?: Record<string, number>;

  // Email capture & UX features
  email_capture_enabled?: boolean;
  email_capture_discount?: number;
  exit_intent_enabled?: boolean;

  // Multi-marché (Sprint 1) — un produit = un marché strict.
  market: Market;
  source_product_ref?: string | null; // lien optionnel vers le même produit physique sur un autre marché
  product_source?: 'auto_discovered' | 'manual_affiliate' | 'own_product' | null;
  /** Nom de la boutique/du revendeur sur la marketplace (ex. AliExpress), affiché dans « Vendu par ». */
  seller_name?: string | null;
  /** Lien YouTube (fabricant ou test), affiché en miniature cliquable sur la fiche. */
  video_url?: string | null;

  // Categories (23/09) — une categorie par produit.
  category_id?: string | null;
  category?: Category | null; // jointure optionnelle, remplie par getAllProducts/getProductBySlug

  // Coût vs gain par produit (Sprint 5, colonnes préparées en Sprint 1)
  cost_price?: number | null;
  ad_spend_allocated?: number | null;
  commission_rate?: number | null; // fraction 0-1, ex. 0.08 = 8%

  created_at: string;
  updated_at: string;
}


export interface ProductFormData {
  name: string;
  slug?: string;
  description: string;
  price: number | null;
  original_price: number | null;
  affiliate_url: string;
  image_url: string;
  active: boolean;
  market?: Market;
  category_id?: string | null;
  hero_title: string;
  hero_subtitle: string;
  pain_points: PainPoint[];
  benefits: Benefit[];
  faq: FAQItem[];
  tiktok_script: string;
  testimonials: Testimonial[];
  meta_title: string;
  meta_description: string;
}

export interface Click {
  id: string;
  product_id: string;
  ip_hash: string | null;
  user_agent: string | null;
  referer: string | null;
  clicked_at: string;
}

export interface PageView {
  id: string;
  product_id: string;
  ip_hash: string | null;
  user_agent: string | null;
  referer: string | null;
  viewed_at: string;
}

export interface GeneratedContent {
  hero_title: string;
  hero_subtitle: string;
  pain_points: PainPoint[];
  benefits: Benefit[];
  faq: FAQItem[];
  tiktok_script: string;
  testimonials: Testimonial[];
  meta_title: string;
  meta_description: string;
}

export interface AnalyticsData {
  product_id: string;
  product_name: string;
  slug: string;
  clicks: number;
  views: number;
  ctr: number;
  epc: number;
  revenue_estimate: number;
}

export interface DashboardStats {
  total_products: number;
  active_products: number;
  clicks_today: number;
  views_today: number;
  total_clicks: number;
  total_views: number;
}

export type ContactType = 'lead' | 'client' | 'fournisseur' | 'partenaire';

/**
 * Une ligne de la table email_leads — soit un lead capturé automatiquement
 * (contact_type='lead', product_id + source_slug renseignés), soit un
 * contact ajouté à la main (client/fournisseur) depuis le Répertoire.
 * `markets` (tableau) permet de rattacher un contact manuel à plusieurs
 * marchés à la fois ; `market` (singulier) reste le marché "principal"
 * pour la compatibilité avec l'export CSV et la sync Brevo existants.
 */
export interface Contact {
  id: string;
  contact_type: ContactType;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  company: string | null;
  website: string | null;
  notes: string | null;
  market: Market;
  markets: Market[];
  product_id: string | null;
  source_slug: string | null;
  created_at: string;
  products?: { name: string; slug: string } | null;
}

/**
 * Une ligne de contact_emails — historique des emails envoyés manuellement
 * à un contact du Répertoire depuis l'admin (distinct des séquences de
 * relance automatiques du module nurture, qui ne passent pas par cette
 * table).
 */
export interface ContactEmail {
  id: string;
  contact_id: string;
  sender_email: string;
  recipient_email: string;
  subject: string;
  body_html: string;
  status: 'sent' | 'failed';
  error: string | null;
  created_at: string;
}

export type InvoiceType = 'invoice' | 'credit_note';
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'cancelled';

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unit_price: number;
  tax_rate: number;
}

/**
 * Facture ou avoir, rattaché à un contact du Répertoire (email_leads).
 * `invoice_number` reste null tant que le document est en brouillon — il
 * n'est attribué qu'à la finalisation, voir lib/invoice-numbering.ts.
 */
export interface Invoice {
  id: string;
  invoice_number: string | null;
  type: InvoiceType;
  contact_id: string;
  market: Market;
  currency: string;
  status: InvoiceStatus;
  line_items: InvoiceLineItem[];
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  issued_at: string | null;
  due_at: string | null;
  notes: string | null;
  credit_note_of: string | null;
  created_at: string;
  updated_at: string;
  contact?: Pick<Contact, 'id' | 'first_name' | 'last_name' | 'company' | 'email' | 'contact_type'> | null;
}

export type BlogPostStatus = 'draft' | 'published';

/** Sortie brute de generateBlogDraft() (lib/ai.ts) — toujours un brouillon à relire, jamais sauvegardé directement. */
export interface BlogDraftContent {
  title: string;
  excerpt: string;
  content: string;
  meta_title: string;
  meta_description: string;
  tags: string[];
}

/**
 * Categorie de blog (05/10, demande Jerome) — rayon editorial principal
 * d'un article (un seul par article), distincte des `categories` produit
 * (logique merchandising differente) et des tags (etiquettes libres,
 * plusieurs par article). `color` est un simple accent visuel (badge),
 * point d'accroche pour un futur design different par categorie.
 */
export interface BlogCategory {
  id: string;
  slug: string;
  name_fr: string;
  name_es: string;
  name_uk: string;
  icon: string | null;
  color: string | null;
  sort_order: number;
  created_at: string;
}

/**
 * Article de blog (04/10, chantier "Blog + Vente directe"). `content` est
 * du markdown brut (editeur @uiw/react-md-editor, rendu public via
 * react-markdown — voir Sprint 2/4). `linked_product_ids` est une
 * reference "molle" (pas de contrainte FK sur les elements d'un uuid[]),
 * validee cote API a l'ecriture. Lance en 'fr' uniquement mais `market`
 * existe deja pour ouvrir ES/UK sans nouvelle migration. `category_id`
 * (05/10) est le rayon principal (optionnel) ; `category` est la version
 * jointe, renvoyee uniquement par les getters publics qui en ont besoin.
 */
export interface BlogPost {
  id: string;
  slug: string;
  market: Market;
  title: string;
  excerpt: string | null;
  content: string;
  cover_image_url: string | null;
  status: BlogPostStatus;
  tags: string[];
  category_id: string | null;
  linked_product_ids: string[];
  author_name: string | null;
  meta_title: string | null;
  meta_description: string | null;
  generated_by_ai: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  category?: BlogCategory | null;
}

/** Donnees du formulaire admin (creation/edition) — id/timestamps gérés côté serveur. */
export interface BlogPostFormData {
  slug: string;
  market: Market;
  title: string;
  excerpt: string;
  content: string;
  cover_image_url: string;
  status: BlogPostStatus;
  tags: string[];
  category_id: string | null;
  linked_product_ids: string[];
  author_name: string;
  meta_title: string;
  meta_description: string;
  generated_by_ai: boolean;
}

export interface ABTest {
  id: string;
  product_id: string;
  name: string;
  variant_a_title: string;
  variant_a_subtitle: string;
  variant_a_cta: string;
  variant_a_views: number;
  variant_a_clicks: number;
  variant_b_title: string;
  variant_b_subtitle: string;
  variant_b_cta: string;
  variant_b_views: number;
  variant_b_clicks: number;
  winner: 'a' | 'b' | null;
  active: boolean;
  market?: Market;
  created_at: string;
}

export interface EmailLead {
  id: string;
  product_id: string;
  email: string;
  source_slug: string;
  created_at: string;
}

export interface HealthScore {
  score: number; // 0-100
  details: {
    has_image: boolean;
    has_ai_content: boolean;
    has_price: boolean;
    has_affiliate_url: boolean;
    has_pixel: boolean;
    ctr_ok: boolean;
    has_ab_test: boolean;
    is_active: boolean;
  };
}

export interface ImportRow {
  name: string;
  affiliate_url: string;
  price?: string;
  original_price?: string;
  image_url?: string;
  description?: string;
}

export interface Database {
  public: {
    Tables: {
      products: {
        Row: Product;
        Insert: Omit<Product, 'id' | 'created_at' | 'updated_at' | 'redirect_code'> & {
          redirect_code?: string;
        };
        Update: Partial<Omit<Product, 'id' | 'created_at'>>;
      };
      clicks: {
        Row: Click;
        Insert: Omit<Click, 'id' | 'clicked_at'>;
        Update: Partial<Omit<Click, 'id'>>;
      };
      page_views: {
        Row: PageView;
        Insert: Omit<PageView, 'id' | 'viewed_at'>;
        Update: Partial<Omit<PageView, 'id'>>;
      };
    };
  };
}
