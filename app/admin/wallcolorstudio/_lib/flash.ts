import { redirect } from 'next/navigation';

/** Messages affichés après une action. Seuls des CODES voyagent dans l'URL : un lien piégé ne peut pas afficher un texte arbitraire. */
export const FLASH: Record<string, { tone: 'ok' | 'bad'; text: string }> = {
  saved: { tone: 'ok', text: 'Modifications enregistrées.' },
  created: { tone: 'ok', text: 'Élément créé.' },
  deleted: { tone: 'ok', text: 'Élément supprimé.' },
  status: { tone: 'ok', text: 'Statut mis à jour. Aucun e-mail n\'a été envoyé au client (envoi d\'e-mails non branché).' },
  shipped: { tone: 'ok', text: 'Expédition enregistrée, commande passée en « Expédiée ». Aucun e-mail n\'a été envoyé au client (non branché).' },
  note: { tone: 'ok', text: 'Note ajoutée.' },
  refund_requested: { tone: 'ok', text: 'Demande de remboursement enregistrée. ATTENTION : rien n\'a été remboursé chez Stripe (appel API non branché). Effectuez le remboursement dans le tableau de bord Stripe, puis cliquez sur « Marquer comme effectué ».' },
  refund_done: { tone: 'ok', text: 'Remboursement marqué comme effectué (saisi à la main : vérifiez qu\'il existe bien dans Stripe).' },
  refund_cancelled: { tone: 'ok', text: 'Demande de remboursement annulée.' },
  stock_moved: { tone: 'ok', text: 'Mouvement de stock enregistré.' },
  invalid: { tone: 'bad', text: 'Données invalides : vérifiez les champs du formulaire.' },
  forbidden: { tone: 'bad', text: 'Action impossible dans l\'état actuel (statut non autorisé ou élément modifié entre-temps). Rechargez la page.' },
  not_found: { tone: 'bad', text: 'Élément introuvable.' },
  conflict: { tone: 'bad', text: 'Conflit : cette valeur existe déjà (identifiant, code ou règle de prix déjà active).' },
  rights: { tone: 'bad', text: 'Une œuvre ne peut être publiée que si ses droits sont confirmés (statut différent de « à vérifier »).' },
  refund_too_high: { tone: 'bad', text: 'Montant supérieur à ce qui reste remboursable sur cette commande.' },
  feature_saved: { tone: 'ok', text: 'Fonctions du site enregistrées. L\'effet sur le site public peut prendre jusqu\'à 30 secondes.' },
  feature_not_ready: { tone: 'bad', text: 'Enregistré, mais une fonction « pas encore prête » n\'a pas pu être activée (elle n\'est pas encore codée dans la boutique). Les autres modifications sont enregistrées.' },
  job_updated: { tone: 'ok', text: 'Tâche de production mise à jour.' },
  refund_stripe_not_wired: { tone: 'bad', text: 'Le remboursement Stripe automatique n\'est PAS encore branché dans la boutique : rien n\'a été remboursé. Remboursez dans le tableau de bord Stripe, puis cliquez sur « Marquer comme effectué ».' },
  refund_shop_unreachable: { tone: 'bad', text: 'La boutique ne répond pas (WCS_SHOP_URL, processus PM2 « wallcolorstudio » arrêté ?). Rien n\'a été remboursé.' },
  refund_not_configured: { tone: 'bad', text: 'WCS_INTERNAL_API_KEY n\'est pas défini côté OPF : impossible d\'appeler la boutique. Rien n\'a été remboursé.' },
  refund_rejected: { tone: 'bad', text: 'La boutique a refusé la demande (clé interne différente des deux côtés, ou demande déjà traitée). Rien n\'a été remboursé.' },
  db: { tone: 'bad', text: 'La base de données n\'est pas disponible. Aucune modification n\'a été faite.' },
};

export function flashRedirect(path: string, code: keyof typeof FLASH & string): never {
  const sep = path.includes('?') ? '&' : '?';
  redirect(`${path}${sep}f=${code}`);
}
