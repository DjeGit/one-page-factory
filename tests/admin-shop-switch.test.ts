import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { vi } from 'vitest';

let current = '/admin';
vi.mock('next/navigation', () => ({ usePathname: () => current }));

import ShopSwitch from '@/components/admin/ShopSwitch';

const render = (path: string) => {
  current = path;
  return renderToStaticMarkup(ShopSwitch({ wcsLogoSrc: 'data:image/svg+xml;utf8,x' }) as any);
};

describe('ShopSwitch (bandeau des deux logos)', () => {
  it('Tendpick est actif sur /admin et ses sous-pages', () => {
    for (const p of ['/admin', '/admin/products', '/admin/settings/integrations']) {
      const html = render(p);
      expect(html).toMatch(/aria-label="Administrer Tendpick"[^>]*aria-current="page"|aria-current="page"[^>]*aria-label="Administrer Tendpick"/);
      expect(html).not.toMatch(/aria-current="page"[^>]*aria-label="Administrer Wall Color Studio"/);
    }
  });
  it('Wall Color Studio est actif sur /admin/wallcolorstudio et ses sous-pages', () => {
    for (const p of ['/admin/wallcolorstudio', '/admin/wallcolorstudio/commandes/12']) {
      const html = render(p);
      expect(html).toMatch(/href="\/admin\/wallcolorstudio"/);
      expect(html.match(/aria-current="page"/g)?.length).toBe(1);
      expect(html.indexOf('aria-current="page"')).toBeGreaterThan(html.indexOf('Administrer Wall Color Studio') - 400);
    }
  });
  it('les deux liens existent toujours', () => {
    const html = render('/admin/blog');
    expect(html).toContain('href="/admin"');
    expect(html).toContain('href="/admin/wallcolorstudio"');
  });
});
