import { z } from 'zod';
import { env } from './env';
import { auth } from './firebase';
import type { UploadInput } from './schemas';
import { PostSchema, type Post } from '../types/post';

const TIMEOUT_MS = 60_000;

/** A failed request whose message can be shown to the user. */
export class ApiError extends Error {}

const ErrorBodySchema = z.object({ error: z.string() });

const SignatureSchema = z.object({
  cloudName: z.string(),
  apiKey: z.string(),
  timestamp: z.number(),
  folder: z.string(),
  signature: z.string(),
  allowedFormats: z.string(),
});

const CloudinaryUploadSchema = z.object({ secure_url: z.url() });

/** Reads a JSON body; a non-2xx status becomes an ApiError with the API's own message. */
async function readJson(response: Response): Promise<unknown> {
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = ErrorBodySchema.safeParse(data);
    throw new ApiError(parsed.success ? parsed.data.error : `Request failed (HTTP ${response.status})`);
  }
  return data;
}

export async function fetchPosts(signal: AbortSignal): Promise<Post[]> {
  const response = await fetch(new URL('/api/v2/posts', env.VITE_API_URL), { signal });
  return z.array(PostSchema).parse(await readJson(response));
}

async function postJson(path: string, body: unknown, signal: AbortSignal): Promise<unknown> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new ApiError('Your session has ended. Sign in again.');

  const response = await fetch(new URL(path, env.VITE_API_URL), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
    signal,
  });
  return readJson(response);
}

/** Signs, uploads the binary straight to Cloudinary, then stores only its CDN URL and the caption. */
export async function createPost({ file, caption }: UploadInput): Promise<void> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);

  const signed = SignatureSchema.parse(
    await postJson('/api/v2/media/sign', { mimeType: file.type, size: file.size }, signal),
  );

  // Exactly the signed parameters. No Content-Type header: the browser sets the multipart boundary.
  const form = new FormData();
  form.set('file', file);
  form.set('api_key', signed.apiKey);
  form.set('timestamp', String(signed.timestamp));
  form.set('folder', signed.folder);
  form.set('allowed_formats', signed.allowedFormats);
  form.set('signature', signed.signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`, {
    method: 'POST',
    body: form,
    signal,
  });
  if (!response.ok) throw new ApiError('The image was rejected. Check that the file is a valid image.');
  const { secure_url: mediaUrl } = CloudinaryUploadSchema.parse(await response.json());

  await postJson('/api/v2/posts', { caption, mediaUrl }, signal);
}
