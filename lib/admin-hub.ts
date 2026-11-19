/**
 * Écran de choix du site d'administration (Tendpick / Wall Color Studio).
 * À la première connexion de la journée, le back-office affiche deux logos ; le choix est mémorisé jusqu'à minuit
 * (heure de Madrid, fuseau de l'exploitation) par un cookie qui ne contient QUE la date, aucune donnée sensible.
 */
export const HUB_COOKIE = 'admin_hub';

/** Date du jour AAAA-MM-JJ à Madrid (indépendante du fuseau du serveur). */
export function todayInMadrid(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return parts; // en-CA donne déjà AAAA-MM-JJ
}

/** Vrai si le choix du site a déjà été fait aujourd'hui. */
export function hubDoneToday(cookieValue: string | undefined | null, now: Date = new Date()): boolean {
  return cookieValue === todayInMadrid(now);
}

export type HubChoice = 'tendpick' | 'wcs' | 'reset';

/** Liste blanche des destinations (jamais d'URL fournie par l'appelant : pas de redirection ouverte). */
export function hubTarget(choice: string | null | undefined): { choice: HubChoice; path: string } | null {
  if (choice === 'tendpick') return { choice, path: '/admin' };
  if (choice === 'wcs') return { choice, path: '/admin/wallcolorstudio' };
  if (choice === 'reset') return { choice, path: '/admin' };
  return null;
}
