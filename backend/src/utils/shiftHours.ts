export interface WorkedShift {
  openedAt: Date;
  closedAt: Date | null;
  openedBy: { id: string; name: string };
}

export interface StaffHours {
  id: string;
  name: string;
  shifts: number;
  minutes: number;
  /** Азыр сменада */
  working: boolean;
}

/** Ким канча смена ачып, канча убакыт иштеди. Ачык смена азыркы убакытка чейин эсептелет */
export function staffHours(shifts: WorkedShift[], now = new Date()): StaffHours[] {
  const map = new Map<string, StaffHours>();
  for (const s of shifts) {
    const row = map.get(s.openedBy.id) ?? { ...s.openedBy, shifts: 0, minutes: 0, working: false };
    row.shifts += 1;
    row.minutes += Math.max(0, Math.floor(((s.closedAt ?? now).getTime() - s.openedAt.getTime()) / 60_000));
    row.working ||= !s.closedAt;
    map.set(row.id, row);
  }
  return [...map.values()].sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name));
}
