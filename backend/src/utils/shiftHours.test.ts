import { describe, expect, it } from 'vitest';
import { staffHours } from './shiftHours';

const at = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 20, h, m));
const a = { id: 'a', name: 'Айбек' };
const b = { id: 'b', name: 'Бегимай' };

describe('staffHours', () => {
  it('жабык жана ачык сменалардын убактысын кошот', () => {
    const rows = staffHours(
      [
        { openedAt: at(3), closedAt: at(7, 30), openedBy: a },
        { openedAt: at(8), closedAt: null, openedBy: a },
        { openedAt: at(3), closedAt: at(12), openedBy: b },
      ],
      at(9),
    );
    expect(rows).toEqual([
      { ...b, shifts: 1, minutes: 540, working: false },
      { ...a, shifts: 2, minutes: 330, working: true },
    ]);
  });

  it('смена жок болсо, тизме бош', () => {
    expect(staffHours([])).toEqual([]);
  });
});
