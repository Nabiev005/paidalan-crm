import { describe, expect, it } from 'vitest';
import { DEFAULT_DASHBOARD, menuSchema, normalizeMenu, widgetsSchema } from './layout';

describe('menu', () => {
  it('жөндөөлөрдү жана колдонуучуларды админден жашырууга болбойт', () => {
    const out = normalizeMenu([
      { key: 'settings', hidden: true, roles: ['SELLER'], label: '  ' },
      { key: 'users', hidden: true, roles: [], label: 'Кызматкерлер' },
      { key: 'tasks', hidden: true, roles: ['SELLER'], label: null },
    ]);
    expect(out[0]).toEqual({ key: 'settings', hidden: false, roles: ['ADMIN', 'SELLER'], label: null });
    expect(out[1]).toMatchObject({ hidden: false, roles: ['ADMIN'], label: 'Кызматкерлер' });
    expect(out[2]).toMatchObject({ hidden: true, roles: ['SELLER'] });
  });

  it('кайталанган беттер бир жолу гана калат', () => {
    expect(normalizeMenu([{ key: 'tasks', hidden: false, roles: [] }, { key: 'tasks', hidden: true, roles: [] }])).toHaveLength(1);
  });

  it('белгисиз бет ачкычы кабыл алынбайт', () => {
    expect(menuSchema.safeParse([{ key: 'pipeline:abc123', roles: ['ADMIN'] }]).success).toBe(true);
    expect(menuSchema.safeParse([{ key: 'report:x_1', roles: [] }]).success).toBe(true);
    expect(menuSchema.safeParse([{ key: 'hack', roles: [] }]).success).toBe(false);
  });
});

describe('widgets', () => {
  it('демейки башкы бет туура', () => {
    expect(widgetsSchema.safeParse(DEFAULT_DASHBOARD).success).toBe(true);
  });
  it('туура эмес өлчөм же түр кабыл алынбайт', () => {
    expect(widgetsSchema.safeParse([{ id: 'a', type: 'funnel', size: 5 }]).success).toBe(false);
    expect(widgetsSchema.safeParse([{ id: 'a', type: 'unknown', size: 6 }]).success).toBe(false);
  });
});
