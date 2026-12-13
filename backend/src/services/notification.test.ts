import { describe, expect, it } from 'vitest';
import { taskNotifications, REMIND_BEFORE_MIN } from './notification.service';

const now = new Date('2026-12-13T06:00:00Z'); // Бишкек 12:00
const me = 'u1';
const task = (id: string, dueAt: string, opts: { createdAt?: string; by?: string } = {}) => ({
  id,
  title: 'Чалуу',
  dueAt: new Date(dueAt),
  createdAt: new Date(opts.createdAt ?? '2026-12-01T00:00:00Z'),
  clientId: 'c1',
  client: { name: 'Азамат' },
  createdBy: { id: opts.by ?? me, name: opts.by ? 'Админ' : 'Мен' },
});

describe('taskNotifications', () => {
  it('мөөнөтү өткөн задача эскертүү берет', () => {
    const [n] = taskNotifications([task('t1', '2026-12-13T05:00:00Z')], me, now);
    expect(n.kind).toBe('task_overdue');
    expect(n.notifyAt).toBe('2026-12-13T05:00:00.000Z');
  });

  it(`бүгүнкү задача ${REMIND_BEFORE_MIN} мүнөт калганда гана белги кошот`, () => {
    const later = taskNotifications([task('t2', '2026-12-13T09:00:00Z')], me, now)[0];
    expect(later.kind).toBe('task_due');
    expect(later.notifyAt).toBeNull();
    const soon = taskNotifications([task('t3', '2026-12-13T06:10:00Z')], me, now)[0];
    expect(soon.notifyAt).toBe('2026-12-13T05:55:00.000Z');
  });

  it('эртеңки задача тизмеге кирбейт (Бишкек убактысы менен)', () => {
    // 18:00 UTC = Бишкекте эртең 00:00
    expect(taskNotifications([task('t4', '2026-12-13T18:00:00Z')], me, now)).toHaveLength(0);
    expect(taskNotifications([task('t5', '2026-12-13T17:59:00Z')], me, now)).toHaveLength(1);
  });

  it('башка бирөө койгон жаңы задача өзүнчө эскертүү болот', () => {
    const items = taskNotifications([task('t6', '2026-12-20T06:00:00Z', { createdAt: '2026-12-12T06:00:00Z', by: 'u2' })], me, now);
    expect(items.map((i) => i.kind)).toEqual(['task_assigned']);
    expect(items[0].by).toBe('Админ');
  });

  it('өзүм койгон задача «жаңы задача» болуп чыкпайт', () => {
    expect(taskNotifications([task('t7', '2026-12-20T06:00:00Z', { createdAt: '2026-12-12T06:00:00Z' })], me, now)).toHaveLength(0);
  });
});
