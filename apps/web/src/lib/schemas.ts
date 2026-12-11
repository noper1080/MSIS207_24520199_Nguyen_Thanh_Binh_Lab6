import { z } from 'zod';

const email = z.email('Enter a valid email address');

// Sign-in only checks presence, so a length rule can never lock out an existing account.
export const LoginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
});

export const RegisterSchema = z.object({
  username: z
    .string()
    .min(3, 'Username needs at least 3 characters')
    .max(30, 'Username can have at most 30 characters')
    .regex(/^[A-Za-z0-9_]*$/, 'Use only letters, digits and underscores'),
  email,
  password: z
    .string()
    .min(8, 'Password needs at least 8 characters')
    .max(64, 'Password can have at most 64 characters'),
});

export type LoginInput = z.infer<typeof LoginSchema>;
export type RegisterInput = z.infer<typeof RegisterSchema>;
