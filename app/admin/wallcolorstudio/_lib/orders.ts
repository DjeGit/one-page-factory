export const ORDER_STATUSES = [
  'draft', 'pending_payment', 'paid', 'file_check', 'on_hold', 'in_production',
  'quality_check', 'shipped', 'delivered', 'cancelled', 'refunded', 'return_requested',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  draft: 'Brouillon',
  pending_payment: 'En attente de paiement',
  paid: 'Payée',
  file_check: 'Fichier à valider',
  on_hold: 'En attente du client',
  in_production: 'En production',
  quality_check: 'Contrôle qualité',
  shipped: 'Expédiée',
  delivered: 'Livrée',
  cancelled: 'Annulée',
  refunded: 'Remboursée',
  return_requested: 'Retour demandé',
};

export type Tone = 'ok' | 'warn' | 'bad' | 'neutral' | 'info';
export const STATUS_TONE: Record<OrderStatus, Tone> = {
  draft: 'neutral', pending_payment: 'neutral', paid: 'info', file_check: 'warn', on_hold: 'warn',
  in_production: 'info', quality_check: 'info', shipped: 'ok', delivered: 'ok',
  cancelled: 'neutral', refunded: 'bad', return_requested: 'warn',
};

/**
 * Transitions proposées dans l'admin.
 * - « paid » n'est JAMAIS posé à la main : il vient du webhook de paiement (jamais d'une redirection navigateur).
 * - « refunded » n'est pas choisi à la main : il est posé quand les remboursements exécutés couvrent le total.
 */
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  draft: ['cancelled'],
  pending_payment: ['cancelled'],
  paid: ['file_check', 'in_production', 'on_hold', 'cancelled'],
  file_check: ['in_production', 'on_hold', 'cancelled'],
  on_hold: ['file_check', 'in_production', 'cancelled'],
  in_production: ['quality_check', 'shipped', 'on_hold', 'cancelled'],
  quality_check: ['shipped', 'in_production', 'on_hold'],
  shipped: ['delivered', 'return_requested'],
  delivered: ['return_requested'],
  return_requested: ['delivered'],
  cancelled: [],
  refunded: [],
};

export function isOrderStatus(v: string): v is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(v);
}
/** Statuts qui comptent dans le chiffre d'affaires (commande payée, non annulée, non remboursée). */
export const REVENUE_STATUSES = ['paid', 'file_check', 'on_hold', 'in_production', 'quality_check', 'shipped', 'delivered', 'return_requested'];

export const FILE_STATUS_LABEL: Record<string, string> = {
  pending: 'En attente', rendered: 'Généré', needs_fix: 'À corriger', approved: 'Validé', render_failed: 'Échec de génération',
};
export const JOB_STATUS_LABEL: Record<string, string> = {
  queued: 'En file', in_progress: 'En cours', done: 'Terminé', failed: 'Échec', reprint: 'À refaire',
};
export const DPI_LABEL: Record<string, string> = { excellent: 'Excellent', good: 'Bon', medium: 'Moyen', low: 'Faible' };
export const REFUND_STATUS_LABEL: Record<string, string> = {
  requested: 'Demandé (non exécuté)', succeeded: 'Exécuté (API)', recorded_manual: 'Exécuté (saisi à la main)', failed: 'Échec', cancelled: 'Annulé',
};
export const REFUND_REASON_LABEL: Record<string, string> = {
  customer_request: 'Demande du client', defect: 'Défaut de fabrication', transport_damage: 'Casse au transport',
  file_refused: 'Fichier refusé', duplicate: 'Doublon', other: 'Autre',
};
export const MATERIAL_LABEL: Record<string, string> = { alu: 'Aluminium sublimé', wood_resin: 'Bois + vinyle + résine' };
export const FINISH_LABEL: Record<string, string> = { gloss: 'Brillant', matte: 'Mat', default: '—' };
export const HANGING_LABEL: Record<string, string> = { float: 'Flottant', standoff: 'Distanciateurs', rear_hooks: 'Crochets arrière', default: '—' };
