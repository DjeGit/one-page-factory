-- Vedettes : annonces AliExpress propres à l'Espagne (5 décembre 2026).
-- Pourquoi : 4 vedettes (Firebat F1, Magcubic HY350MAX, Potensic ATOM SE, Flashforge AD5X) étaient des offres locales françaises
-- (« Expédié depuis France ») que l'API AliExpress ne renvoie pas pour l'Espagne : aucune fiche tendpick.es n'avait été créée.
-- Les annonces ci-dessous ont été relevées avec la livraison réglée sur l'Espagne (A Coruña) : même référence, livrable en Espagne,
-- note de 4,3 minimum, livraison annoncée du 10 au 13 décembre.
-- À lancer APRÈS la migration 20261204000001_trend_candidates_url_es.sql (la colonne est aussi créée ici si elle manque), et après le déploiement du code.
-- Effet : les 4 produits repassent « OUI / en file » ; le serveur ne crée que les fiches ES manquantes (les fiches FR en ligne
-- gardent leurs textes, leur lien et leur prix sont seulement rafraîchis), puis met les fiches ES en ligne si tous les contrôles sont verts.
ALTER TABLE trend_candidates ADD COLUMN IF NOT EXISTS url_es text;

UPDATE trend_candidates c
SET url_es = v.url, price_es = v.price, decision = 'yes', status = 'validated', decided_at = now(), error = NULL, updated_at = now()
FROM (VALUES
  ('1005011939341837', 'https://www.aliexpress.com/item/1005013147419261.html', 433.28),  -- Firebat F1P Ryzen 7 H255 16 Go / 512 Go (envoi UE, 4,3 / 165 ventes)
  ('1005011680482297', 'https://www.aliexpress.com/item/1005010257648305.html', 83.58),   -- Magcubic HY350Max 900 ANSI, commande vocale (envoi Espagne, 4,9 / 10 000+ ventes)
  ('1005009530474797', 'https://www.aliexpress.com/item/1005008722015469.html', 278.39),  -- Potensic ATOM SE GPS 4K < 249 g (envoi France, 4,8 / 178 avis)
  ('1005012649952000', 'https://www.aliexpress.com/item/1005013010776369.html', 360.39)   -- Flashforge AD5X multicolore (envoi Espagne, 4,9 / 8 000+ ventes)
) AS v(ae_id, url, price)
WHERE c.aliexpress_id = v.ae_id AND c.source = 'selection' AND c.is_vedette AND c.status IN ('live', 'ready', 'error', 'validated');

SELECT name, status, decision, url_es, price_es FROM trend_candidates WHERE source = 'selection' AND is_vedette ORDER BY category_slug;
