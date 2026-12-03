-- Recentrage de Tendpick (03/12/2026, demande Jerome) : on ne garde que ce que Jerome aime.
-- 6 catégories : Ordinateur, Instruments de musique, Son, Image (TV, projecteurs), Drone, Imprimante 3D.
-- Marchés : France + Espagne (le Royaume-Uni est mis en pause : il n'est plus actif sur aucune catégorie).
--
-- Cette migration ne supprime RIEN : elle crée les 6 catégories et désactive les anciennes (elles disparaissent du site et du menu,
-- leurs produits gardent leur ligne et leur catégorie). Relancer ce script est sans danger.
-- La mise hors ligne des anciennes fiches est un script à part (recentrage-categories/3-mettre-hors-ligne.sql), à lancer APRÈS la mesure.
-- À exécuter APRÈS avoir déployé le code (le worker et la page Tendance utilisent les nouveaux slugs).

INSERT INTO categories (slug, name_fr, name_es, name_uk, icon, sort_order, is_active, active_markets) VALUES
  ('ordinateur',          'Ordinateur',             'Ordenador',            'Computers',            '💻', 1, true, ARRAY['fr','es']::text[]),
  ('instruments-musique', 'Instruments de musique', 'Instrumentos musicales','Musical instruments', '🎸', 2, true, ARRAY['fr','es']::text[]),
  ('son',                 'Son',                    'Sonido',               'Audio',                '🎧', 3, true, ARRAY['fr','es']::text[]),
  ('image',               'Image',                  'Imagen',               'TV & projectors',      '📺', 4, true, ARRAY['fr','es']::text[]),
  ('drone',               'Drone',                  'Dron',                 'Drones',               '🚁', 5, true, ARRAY['fr','es']::text[]),
  ('imprimante-3d',       'Imprimante 3D',          'Impresora 3D',         '3D printers',          '🖨️', 6, true, ARRAY['fr','es']::text[])
ON CONFLICT (slug) DO UPDATE
  SET name_fr = EXCLUDED.name_fr, name_es = EXCLUDED.name_es, name_uk = EXCLUDED.name_uk,
      icon = EXCLUDED.icon, sort_order = EXCLUDED.sort_order, is_active = true, active_markets = EXCLUDED.active_markets;

-- Anciennes catégories : désactivées (pas supprimées), rangées après les nouvelles.
UPDATE categories
SET is_active = false, active_markets = ARRAY[]::text[], sort_order = 100 + sort_order
WHERE slug NOT IN ('ordinateur','instruments-musique','son','image','drone','imprimante-3d')
  AND sort_order < 100;

-- Contrôle : SELECT slug, name_fr, is_active, active_markets, sort_order FROM categories ORDER BY sort_order;
