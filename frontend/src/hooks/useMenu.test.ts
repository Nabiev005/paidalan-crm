import { describe, expect, it } from 'vitest';
import { Columns3 } from 'lucide-react';
import { applyConfig, type MenuPage } from './useMenu';

const page = (key: string, extra: Partial<MenuPage> = {}): MenuPage => ({
  key,
  path: `/${key}`,
  icon: Columns3,
  perm: 'dashboard.view',
  defaultLabel: key,
  label: key,
  allowedRoles: ['ADMIN', 'SELLER'],
  roles: ['ADMIN', 'SELLER'],
  hidden: false,
  lockedRoles: [],
  kind: 'builtin',
  ...extra,
});

const defaults = [page('dashboard'), page('pipeline:a', { kind: 'pipeline' }), page('clients'), page('settings', { lockedRoles: ['ADMIN'], allowedRoles: ['ADMIN'], roles: ['ADMIN'] })];

describe('applyConfig', () => {
  it('жөндөө жок болсо демейки тизме калат', () => {
    expect(applyConfig(defaults, null)).toBe(defaults);
  });

  it('иретти, атты жана жашырууну колдонот', () => {
    const r = applyConfig(defaults, [
      { key: 'clients', label: 'База', hidden: false, roles: ['ADMIN'] },
      { key: 'dashboard', label: null, hidden: true, roles: ['ADMIN', 'SELLER'] },
      { key: 'pipeline:a', label: '  ', hidden: false, roles: ['ADMIN', 'SELLER'] },
      { key: 'settings', label: null, hidden: false, roles: ['ADMIN'] },
    ]);
    expect(r.map((p) => p.key)).toEqual(['clients', 'dashboard', 'pipeline:a', 'settings']);
    expect(r[0].label).toBe('База');
    expect(r[0].roles).toEqual(['ADMIN']);
    expect(r[1].hidden).toBe(true);
    expect(r[2].label).toBe('pipeline:a'); // бош ат — демейкиси
  });

  it('уруксат жок ролду жана кулпуланган беттин жашырылышын четке кагат', () => {
    const r = applyConfig(defaults, [
      { key: 'settings', label: null, hidden: true, roles: ['SELLER', 'REGISTRAR'] },
      { key: 'clients', label: null, hidden: false, roles: ['REGISTRAR', 'SELLER'] },
    ]);
    const settings = r.find((p) => p.key === 'settings')!;
    expect(settings.hidden).toBe(false);
    expect(settings.roles).toEqual(['ADMIN']);
    expect(r.find((p) => p.key === 'clients')!.roles).toEqual(['SELLER']);
  });

  it('өчүрүлгөн бетти таштайт, жаңы бетти кошунасынын артына коёт', () => {
    const r = applyConfig(defaults, [
      { key: 'clients', label: null, hidden: false, roles: ['ADMIN'] },
      { key: 'pipeline:deleted', label: null, hidden: false, roles: ['ADMIN'] },
      { key: 'dashboard', label: null, hidden: false, roles: ['ADMIN'] },
      { key: 'settings', label: null, hidden: false, roles: ['ADMIN'] },
    ]);
    // pipeline:a жөндөөдө жок — демейкиде dashboard'дан кийин турат
    expect(r.map((p) => p.key)).toEqual(['clients', 'dashboard', 'pipeline:a', 'settings']);
  });
});
