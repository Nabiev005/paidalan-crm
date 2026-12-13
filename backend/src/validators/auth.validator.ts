import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1).max(50),
  password: z.string().min(1).max(200),
  remember: z.boolean().optional().default(false),
});

export const googleLoginSchema = z.object({
  credential: z.string().min(20).max(5000),
  remember: z.boolean().optional().default(false),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(100),
});
