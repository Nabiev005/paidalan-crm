import { describe, expect, it } from 'vitest';
import { bucketize, changePercent, conversion, pickLeastLoaded } from './stats';
import { canSeeClient, clientScope, hasPermission } from '../config/permissions';
import { listDayKeys, resolveRange } from './dateRange';

describe('stats', () => {
  it('conversion', () => {
    expect(conversion(1, 3)).toBe(33.3);
    expect(conversion(0, 0)).toBe(0);
    expect(conversion(5, 5)).toBe(100);
  });
  it('changePercent', () => {
    expect(changePercent(150, 100)).toBe(50);
    expect(changePercent(50, 100)).toBe(-50);
    expect(changePercent(0, 0)).toBe(0);
    expect(changePercent(10, 0)).toBeNull();
  });
  it('bucketize белгисиз ачкычты эсептебейт', () => {
    const r = bucketize(['a', 'b'], [{ k: 'a', v: 2 }, { k: 'a', v: 3 }, { k: 'z', v: 9 }], (x) => x.k, (x) => x.v);
    expect(r).toEqual({ a: 5, b: 0 });
  });
  it('pickLeastLoaded', () => {
    expect(pickLeastLoaded(['s1', 's2', 's3'], { s1: 4, s2: 1, s3: 1 })).toBe('s2');
    expect(pickLeastLoaded(['s1', 's2'], {})).toBe('s1');
    expect(pickLeastLoaded([], {})).toBeNull();
  });
});

describe('ролдор жана көрүү чөйрөсү', () => {
  it('регистратор каттай алат, этапты жылдыра албайт', () => {
    expect(hasPermission('REGISTRAR', 'clients.create')).toBe(true);
    expect(hasPermission('REGISTRAR', 'pipeline.move')).toBe(false);
    expect(hasPermission('REGISTRAR', 'tasks.view')).toBe(false);
  });
  it('сатуучу отчеттор менен жөндөөлөргө кире албайт', () => {
    expect(hasPermission('SELLER', 'reports.view')).toBe(false);
    expect(hasPermission('SELLER', 'settings.manage')).toBe(false);
    expect(hasPermission('SELLER', 'pipeline.move')).toBe(true);
  });
  it('canSeeClient', () => {
    const c = { ownerId: 's1', createdById: 'r1' };
    expect(canSeeClient(clientScope({ id: 'a', role: 'ADMIN' }), c)).toBe(true);
    expect(canSeeClient(clientScope({ id: 's1', role: 'SELLER' }), c)).toBe(true);
    expect(canSeeClient(clientScope({ id: 's2', role: 'SELLER' }), c)).toBe(false);
    expect(canSeeClient(clientScope({ id: 's2', role: 'SELLER' }), { ownerId: null, createdById: 'r1' })).toBe(true);
    expect(canSeeClient(clientScope({ id: 'r1', role: 'REGISTRAR' }), c)).toBe(true);
    expect(canSeeClient(clientScope({ id: 'r2', role: 'REGISTRAR' }), c)).toBe(false);
  });
});

describe('dateRange', () => {
  it('апта 7 күн', () => {
    const r = resolveRange('week', undefined, undefined, new Date('2026-12-12T10:00:00Z'));
    expect(listDayKeys(r)).toHaveLength(7);
    expect(listDayKeys(r).at(-1)).toBe('2026-12-12');
  });
  it('Бишкек убактысы: 20:00 UTC — кийинки күн', () => {
    const r = resolveRange('today', undefined, undefined, new Date('2026-12-12T20:00:00Z'));
    expect(listDayKeys(r)).toEqual(['2026-12-13']);
  });
});
