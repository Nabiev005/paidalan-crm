import { CircleDot, Mail, MessageCircle, Phone, Users } from 'lucide-react';
import type { TaskIcon } from '../../utils/types';

const ICONS = { phone: Phone, message: MessageCircle, meeting: Users, mail: Mail, other: CircleDot } as const;

export function TaskTypeIcon({ icon, size = 16 }: { icon?: TaskIcon | null; size?: number }) {
  const Icon = ICONS[icon ?? 'other'] ?? CircleDot;
  return <Icon size={size} className="task-type-icon" aria-hidden />;
}

export const TASK_ICON_KEYS = Object.keys(ICONS) as TaskIcon[];
