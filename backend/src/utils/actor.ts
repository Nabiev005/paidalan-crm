import type { Role } from '@prisma/client';

/** Аракетти аткарып жаткан колдонуучу (аудит жана укук текшерүү үчүн) */
export interface Actor {
  id: string;
  role: Role;
  ip?: string;
}
