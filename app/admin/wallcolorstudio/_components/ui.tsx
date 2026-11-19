import Link from 'next/link';
import type { ReactNode } from 'react';
import { FLASH } from '@/app/admin/wallcolorstudio/_lib/flash';
import type { Tone } from '@/app/admin/wallcolorstudio/_lib/orders';

/* Style calqué sur l'admin d'OPF : cartes rounded-2xl blanches, bordure gray-200, couleur primary-*, texte gray-*. */
export const inputCls =
  'w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-100';
export const labelCls = 'block text-sm font-semibold text-gray-700 mb-1';
export const btnPrimary =
  'inline-flex items-center justify-center rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-700';
export const btnSecondary =
  'inline-flex items-center justify-center rounded-xl bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-gray-800';
export const btnGhost =
  'inline-flex items-center justify-center rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-100';
export const btnDanger =
  'inline-flex items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700';
export const thCls = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 whitespace-nowrap';
export const tdCls = 'px-3 py-2 align-top text-sm text-gray-800';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-black text-gray-900">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-sm text-gray-500">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function Card({ title, children, className = '', id }: { title?: string; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`rounded-2xl border border-gray-200 bg-white p-5 shadow-sm ${className}`}>
      {title ? <h2 className="mb-3 text-lg font-bold text-gray-900">{title}</h2> : null}
      {children}
    </section>
  );
}

const TONES: Record<Tone, string> = {
  ok: 'bg-green-50 text-green-800 border-green-200',
  warn: 'bg-amber-50 text-amber-800 border-amber-300',
  bad: 'bg-red-50 text-red-700 border-red-200',
  info: 'bg-blue-50 text-blue-800 border-blue-200',
  neutral: 'bg-gray-50 text-gray-600 border-gray-200',
};
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]}`}>{children}</span>;
}

export function Stat({ label, value, hint, tone = 'neutral', href }: { label: string; value: ReactNode; hint?: string; tone?: Tone; href?: string }) {
  const border = tone === 'bad' ? 'border-red-200 bg-red-50' : tone === 'warn' ? 'border-amber-300 bg-amber-50' : 'border-gray-200 bg-white';
  const body = (
    <div className={`h-full rounded-2xl border p-4 shadow-sm ${border}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 text-3xl font-black text-gray-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-gray-500">{hint}</p> : null}
    </div>
  );
  return href ? <Link href={href} className="block h-full rounded-2xl hover:opacity-90">{body}</Link> : body;
}

export function Flash({ code }: { code?: string | string[] }) {
  const c = Array.isArray(code) ? code[0] : code;
  const f = c ? FLASH[c] : undefined;
  if (!f) return null;
  return (
    <div role="status" className={`mb-4 rounded-xl border px-4 py-3 text-sm ${f.tone === 'ok' ? 'border-green-200 bg-green-50 text-green-900' : 'border-red-200 bg-red-50 text-red-800'}`}>
      {f.text}
    </div>
  );
}

/** État affiché à la place des données quand la base est absente ou en erreur : jamais de fausses valeurs. */
export function DbState({ state }: { state: 'no-db' | 'error' }) {
  if (state === 'no-db') {
    return (
      <div role="alert" className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 p-6">
        <p className="text-xl font-black text-gray-900">Base de données Wall Color Studio non connectée</p>
        <p className="mt-2 text-sm text-gray-700">
          Aucune donnée n&apos;est affichée parce que <code className="rounded bg-white px-1">WCS_DATABASE_URL</code> n&apos;est pas défini
          sur ce serveur (ou n&apos;a pas été transmis à PM2). Aucun chiffre ne serait réel : rien n&apos;est donc montré. Cela n&apos;affecte pas Tendpick.
        </p>
        <p className="mt-2 text-sm text-gray-700">
          Marche à suivre : <code className="rounded bg-white px-1">opf-module/README.md</code>, étape « Variables d&apos;environnement ».
        </p>
      </div>
    );
  }
  return (
    <div role="alert" className="rounded-2xl border-2 border-dashed border-red-300 bg-red-50 p-6">
      <p className="text-xl font-black text-red-700">La base de Wall Color Studio répond mal</p>
      <p className="mt-2 text-sm text-gray-700">
        Une requête a échoué (base injoignable, mot de passe changé, ou migrations non appliquées). Le détail est dans les journaux d&apos;OPF
        (<code className="rounded bg-white px-1">pm2 logs opf</code>, lignes « [wcs-admin] »). Rien n&apos;est affiché plutôt que des données douteuses.
      </p>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">{children}</p>;
}

export function TableWrap({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white"><table className="min-w-full divide-y divide-gray-200">{children}</table></div>;
}
