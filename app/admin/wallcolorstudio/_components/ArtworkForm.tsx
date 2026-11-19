import { Card, btnPrimary, inputCls, labelCls } from './ui';

type Row = Record<string, any>;
interface Props {
  action: (fd: FormData) => void | Promise<void>;
  artists: Row[];
  collections: Row[];
  selected?: string[];
  values?: Row;
  submitLabel: string;
}

const RIGHTS: [string, string][] = [
  ['pending', 'À vérifier (ne peut pas être publiée)'],
  ['own', 'Création propre'],
  ['licensed', 'Sous licence (artiste)'],
  ['public_domain', 'Domaine public'],
];

export default function ArtworkForm({ action, artists, collections, selected = [], values = {}, submitLabel }: Props) {
  const v = (k: string) => (values[k] ?? '') as string;
  return (
    <form action={action} className="space-y-6">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <Card title="Identité">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className={labelCls} htmlFor="slug">Identifiant d&apos;URL</label><input id="slug" name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} defaultValue={v('slug')} className={inputCls} /></div>
          <div><label className={labelCls} htmlFor="artist_id">Artiste</label>
            <select id="artist_id" name="artist_id" defaultValue={v('artist_id')} className={inputCls}><option value="">— aucun —</option>{artists.map((a) => <option key={a.id} value={a.id}>{a.name}{a.sample ? ' (exemple)' : ''}</option>)}</select></div>
          {(['es', 'fr', 'en'] as const).map((l) => (
            <div key={l}><label className={labelCls} htmlFor={`title_${l}`}>Titre ({l === 'es' ? 'espagnol' : l === 'fr' ? 'français' : 'anglais'})</label>
              <input id={`title_${l}`} name={`title_${l}`} required maxLength={160} defaultValue={v(`title_${l}`)} className={inputCls} /></div>
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {(['es', 'fr', 'en'] as const).map((l) => (
            <div key={l}><label className={labelCls} htmlFor={`description_${l}`}>Description ({l})</label>
              <textarea id={`description_${l}`} name={`description_${l}`} rows={3} maxLength={2000} defaultValue={v(`description_${l}`)} className={inputCls} /></div>
          ))}
        </div>
      </Card>
      <Card title="Classement">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className={labelCls} htmlFor="tags">Mots-clés (séparés par des virgules)</label><input id="tags" name="tags" defaultValue={Array.isArray(values.tags) ? values.tags.join(', ') : ''} className={inputCls} /></div>
          <div><label className={labelCls} htmlFor="dominant_colors">Couleurs dominantes (#RRGGBB, séparées par des virgules)</label><input id="dominant_colors" name="dominant_colors" defaultValue={Array.isArray(values.dominant_colors) ? values.dominant_colors.join(', ') : ''} placeholder="#E4572E, #2F9E8F" className={inputCls} /></div>
        </div>
        <fieldset className="mt-3"><legend className={labelCls}>Collections</legend>
          {collections.length === 0 ? <p className="text-sm text-gray-500">Aucune collection (voir « Artistes et collections »).</p> : (
            <div className="flex flex-wrap gap-x-5">{collections.map((c) => (
              <label key={c.id} className="inline-flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" name="collection" value={c.id} defaultChecked={selected.includes(c.id)} className="h-5 w-5 accent-primary-600" />{c.name_fr}</label>
            ))}</div>)}
        </fieldset>
      </Card>
      <Card title="Droits, image et publication">
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className={labelCls} htmlFor="rights_status">Droits sur l&apos;image</label>
            <select id="rights_status" name="rights_status" defaultValue={v('rights_status') || 'pending'} className={inputCls}>{RIGHTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div><label className={labelCls} htmlFor="license_notes">Notes de licence</label><input id="license_notes" name="license_notes" maxLength={1000} defaultValue={v('license_notes')} className={inputCls} /></div>
          <div className="sm:col-span-2"><label className={labelCls} htmlFor="image_asset_id">Identifiant du fichier image (asset)</label>
            <input id="image_asset_id" name="image_asset_id" defaultValue={v('image_asset_id')} placeholder="uuid (facultatif)" className={inputCls} />
            <p className="mt-1 text-xs text-gray-500">Le téléversement d&apos;images depuis l&apos;admin n&apos;est pas encore branché : l&apos;image est rattachée par son identifiant.</p></div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6">
          <label className="inline-flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={!!values.active} className="h-5 w-5 accent-primary-600" />Publiée sur le site (droits requis)</label>
          <label className="inline-flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" name="sample" defaultChecked={!!values.sample} className="h-5 w-5 accent-primary-600" />Œuvre d&apos;EXEMPLE (affichée comme telle au public)</label>
        </div>
      </Card>
      <button type="submit" className={btnPrimary}>{submitLabel}</button>
    </form>
  );
}
