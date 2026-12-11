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

// First tier of the upload guard. The API checks the same limits before it signs.
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const UploadSchema = z.object({
  file: z
    .file('Choose an image')
    .min(1, 'This file is empty')
    .max(5 * 1024 * 1024, 'The image must be 5 MB or smaller')
    .mime([...ALLOWED_IMAGE_TYPES], 'Only JPEG, PNG and WebP images are allowed'),
  caption: z
    .string()
    .trim()
    .min(1, 'Enter a caption')
    .max(500, 'Caption can have at most 500 characters'),
});

export type UploadInput = z.infer<typeof UploadSchema>;
