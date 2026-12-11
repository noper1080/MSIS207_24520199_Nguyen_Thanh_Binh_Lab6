import { z } from 'zod';

const required = z.string().min(1);

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive(),
  // The browser sends Origin without a trailing slash.
  CLIENT_ORIGIN: z.url().transform((value) => new URL(value).origin),
  MONGODB_URI: required,
  PUSHER_APP_ID: required,
  PUSHER_KEY: required,
  PUSHER_SECRET: required,
  PUSHER_CLUSTER: required,
  FIREBASE_PROJECT_ID: required,
  FIREBASE_CLIENT_EMAIL: required,
  // Stored on one line with escaped newlines.
  FIREBASE_PRIVATE_KEY: required.transform((value) => value.replace(/\\n/g, '\n')),
  CLOUDINARY_CLOUD_NAME: required,
  CLOUDINARY_API_KEY: required,
  CLOUDINARY_API_SECRET: required,
});

const result = EnvSchema.safeParse(process.env);
if (!result.success) {
  // Name the keys only, never their values.
  const keys = result.error.issues.map((issue) => issue.path.join('.'));
  throw new Error(`Missing or invalid environment variables: ${keys.join(', ')}`);
}

export const env = result.data;
