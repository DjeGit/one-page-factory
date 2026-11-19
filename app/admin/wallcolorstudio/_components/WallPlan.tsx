export interface PlanPanel { n: number; w: number; h: number; x: number | null; y: number | null; label: string }

/**
 * Schéma de composition du mur (à l'échelle, en cm) construit à partir des positions enregistrées dans order_panels.
 * C'est un SCHÉMA des dimensions et positions, pas l'aperçu visuel du design. Sans position, les panneaux sont alignés en ligne.
 */
export default function WallPlan({ panels }: { panels: PlanPanel[] }) {
  if (panels.length === 0) return null;
  const gap = 3;
  let cursor = 0;
  const placed = panels.map((p) => {
    if (p.x !== null && p.y !== null) return { ...p, px: p.x, py: p.y };
    const px = cursor;
    cursor += p.w + gap;
    return { ...p, px, py: 0 };
  });
  const minX = Math.min(...placed.map((p) => p.px));
  const minY = Math.min(...placed.map((p) => p.py));
  const maxX = Math.max(...placed.map((p) => p.px + p.w));
  const maxY = Math.max(...placed.map((p) => p.py + p.h));
  const pad = 6;
  const vw = maxX - minX + pad * 2;
  const vh = maxY - minY + pad * 2;
  const fs = Math.max(3, Math.min(vw, vh) / 14);
  return (
    <figure>
      <svg viewBox={`0 0 ${vw} ${vh}`} role="img" aria-label={`Schéma de la composition : ${panels.length} panneau(x)`} className="h-auto max-h-80 w-full rounded-lg bg-gray-100">
        {placed.map((p) => (
          <g key={p.n}>
            <rect x={p.px - minX + pad} y={p.py - minY + pad} width={p.w} height={p.h} fill="#FFF6EA" stroke="#3B2A22" strokeWidth={Math.max(0.5, fs / 8)} />
            <text x={p.px - minX + pad + p.w / 2} y={p.py - minY + pad + p.h / 2} textAnchor="middle" fontSize={fs} fill="#3B2A22">
              <tspan x={p.px - minX + pad + p.w / 2} dy="-0.2em" fontWeight="700">{p.n}</tspan>
              <tspan x={p.px - minX + pad + p.w / 2} dy="1.3em">{p.label}</tspan>
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 text-xs text-gray-500">Schéma à l&apos;échelle des dimensions et positions commandées (pas l&apos;aperçu visuel).</figcaption>
    </figure>
  );
}
