import { redirect } from 'next/navigation';
import { isAdminAuthenticated } from '@/app/admin/admin-guard';

/**
 * Garde des Server Actions : à appeler EN PREMIER dans chaque action.
 * Une Server Action est un point d'entrée POST public : la garde de page (withAdminAuth) ne la protège pas.
 * Non connecté => redirection vers /admin (le layout d'OPF y affiche le formulaire de connexion).
 * Authentification = celle d'OPF (cookie admin_auth) : ce module n'a PAS de mot de passe propre.
 */
export function requireAdmin(): void {
  if (!isAdminAuthenticated()) redirect('/admin');
}
