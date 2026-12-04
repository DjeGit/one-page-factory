-- Annonce AliExpress propre à l'Espagne (comme url_uk pour le Royaume-Uni).
-- Cas : l'annonce trouvée côté France est une offre locale (entrepôt en France) que l'API ne renvoie pas pour l'Espagne.
-- Vide = on utilise l'annonce française (url_fr, sinon aliexpress_id), comme avant.
ALTER TABLE trend_candidates ADD COLUMN IF NOT EXISTS url_es text;
