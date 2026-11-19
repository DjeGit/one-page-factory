import { describe, it, expect } from 'vitest';
import { hubDoneToday, hubTarget, todayInMadrid } from '@/lib/admin-hub';

describe('admin-hub', () => {
  it('date du jour à Madrid (changement de jour à minuit local, hiver UTC+1)', () => {
    expect(todayInMadrid(new Date('2026-11-19T22:30:00Z'))).toBe('2026-11-19');
    expect(todayInMadrid(new Date('2026-11-19T23:30:00Z'))).toBe('2026-11-20');
  });
  it('été UTC+2', () => {
    expect(todayInMadrid(new Date('2026-07-01T21:59:00Z'))).toBe('2026-07-01');
    expect(todayInMadrid(new Date('2026-07-01T22:01:00Z'))).toBe('2026-07-02');
  });
  it("le choix n'est valable que pour le jour même", () => {
    const now = new Date('2026-11-19T10:00:00Z');
    expect(hubDoneToday('2026-11-19', now)).toBe(true);
    expect(hubDoneToday('2026-11-18', now)).toBe(false);
    expect(hubDoneToday(undefined, now)).toBe(false);
    expect(hubDoneToday('', now)).toBe(false);
  });
  it('destinations en liste blanche seulement', () => {
    expect(hubTarget('tendpick')?.path).toBe('/admin');
    expect(hubTarget('wcs')?.path).toBe('/admin/wallcolorstudio');
    expect(hubTarget('reset')?.choice).toBe('reset');
    expect(hubTarget('https://evil.example')).toBeNull();
    expect(hubTarget('//evil.example')).toBeNull();
    expect(hubTarget(null)).toBeNull();
  });
});
