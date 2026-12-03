-- Sélection de décembre 2026 (recentrage sur 6 catégories) :
--  * trend_candidates reçoit la correspondance Amazon / AliExpress, les commissions, la vedette et le « pourquoi » ;
--  * products reçoit la vedette de la catégorie et la référence Amazon (lien d'achat secondaire + commission).
-- Ne supprime rien. Rejouable sans risque (IF NOT EXISTS partout).

-- Un produit « Amazon seulement » n'a pas d'identifiant AliExpress.
ALTER TABLE trend_candidates ALTER COLUMN aliexpress_id DROP NOT NULL;

ALTER TABLE trend_candidates
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'trends',        -- 'trends' (recherche hebdomadaire) ou 'selection' (sélection de Jerome, jamais purgée)
  ADD COLUMN IF NOT EXISTS amazon_name text,
  ADD COLUMN IF NOT EXISTS asin text,
  ADD COLUMN IF NOT EXISTS amazon_price numeric,                         -- prix Amazon.fr relevé (indicatif, jamais affiché sur le site)
  ADD COLUMN IF NOT EXISTS amazon_rating numeric,
  ADD COLUMN IF NOT EXISTS amazon_reviews integer,
  ADD COLUMN IF NOT EXISTS commission_amazon numeric,                    -- fraction (0.03 = 3 %) ; estimation tant que le taux d'Associates Central n'est pas relevé
  ADD COLUMN IF NOT EXISTS ae_match text CHECK (ae_match IN ('identique', 'equivalent', 'absent')),
  ADD COLUMN IF NOT EXISTS ae_title text,
  ADD COLUMN IF NOT EXISTS price_gap numeric,                            -- prix Amazon - prix AliExpress, en € (positif = moins cher sur AliExpress)
  ADD COLUMN IF NOT EXISTS is_vedette boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS why text;                                     -- « pourquoi je l'ai choisi » (sert de base au texte de la sélection)

-- Un produit Amazon n'apparaît qu'une fois par semaine de sélection.
CREATE UNIQUE INDEX IF NOT EXISTS trend_candidates_asin_week_uidx ON trend_candidates (asin, week) WHERE asin IS NOT NULL;
-- Une seule vedette par catégorie dans la sélection.
CREATE UNIQUE INDEX IF NOT EXISTS trend_candidates_one_vedette_uidx ON trend_candidates (category_slug) WHERE is_vedette AND source = 'selection';
CREATE INDEX IF NOT EXISTS trend_candidates_source_idx ON trend_candidates (source);

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS is_vedette boolean NOT NULL DEFAULT false,    -- produit vedette de sa catégorie (mis en avant sur le site)
  ADD COLUMN IF NOT EXISTS amazon_asin text,
  ADD COLUMN IF NOT EXISTS amazon_commission_rate numeric;               -- fraction, estimation Amazon de la catégorie
CREATE INDEX IF NOT EXISTS products_vedette_idx ON products (category_id) WHERE is_vedette;
