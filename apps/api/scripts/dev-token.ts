import { z } from 'zod';

// Dev helper: prints an ID token for the test account, for use with curl.
// The public Firebase web key comes from apps/web/.env (see the npm script).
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

const { idToken } = z.object({ idToken: z.string() }).parse(await response.json());
process.stdout.write(`${idToken}\n`);
