import { z } from 'zod';

const required = z.string().min(1);

const EnvSchema = z.object({
  VITE_API_URL: z.url(),
  VITE_PUSHER_KEY: required,
  VITE_PUSHER_CLUSTER: required,
  VITE_FIREBASE_API_KEY: required,
  VITE_FIREBASE_AUTH_DOMAIN: required,
  VITE_FIREBASE_PROJECT_ID: required,
  VITE_FIREBASE_APP_ID: required,
});

const result = EnvSchema.safeParse(import.meta.env);
if (!result.success) {
  // Name the keys only, never their values.
  const keys = result.error.issues.map((issue) => issue.path.join('.'));
  throw new Error(`Missing or invalid environment variables: ${keys.join(', ')}`);
}

export const env = result.data;
