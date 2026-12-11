import { z } from 'zod';

/**
 * Signs the test account in through the Firebase Auth REST API and returns its ID token.
 * The public Firebase web key comes from apps/web/.env (see the npm scripts).
 */
export async function getDevToken(): Promise<string> {
  const env = z
    .object({
      VITE_FIREBASE_API_KEY: z.string().min(1),
      TEST_EMAIL: z.email(),
      TEST_PASSWORD: z.string().min(1),
    })
    .parse(process.env);

  const url = new URL('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword');
  url.searchParams.set('key', env.VITE_FIREBASE_API_KEY);

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: env.TEST_EMAIL, password: env.TEST_PASSWORD, returnSecureToken: true }),
  });
  if (!response.ok) {
    throw new Error(`Sign-in failed with HTTP ${response.status}: check TEST_EMAIL and TEST_PASSWORD`);
  }
  return z.object({ idToken: z.string() }).parse(await response.json()).idToken;
}
