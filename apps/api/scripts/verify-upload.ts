import { z } from 'zod';
import { env } from '../src/env';
import { signUpload } from '../src/lib/signUpload';
import { getDevToken } from './getDevToken';

// Checks the signed upload flow against the running API and the real Cloudinary account.
const SignatureSchema = z.object({
  cloudName: z.string(),
  apiKey: z.string(),
  timestamp: z.number(),
  folder: z.string(),
  signature: z.string(),
  allowedFormats: z.string(),
});
type Signature = z.infer<typeof SignatureSchema>;

// A 1x1 PNG, so the script needs no image file.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

async function requestSignature(): Promise<Signature> {
  const response = await fetch(`http://localhost:${env.PORT}/api/v2/media/sign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await getDevToken()}` },
    body: JSON.stringify({ mimeType: 'image/png', size: PNG.byteLength }),
  });
  if (!response.ok) throw new Error(`Sign request failed with HTTP ${response.status}`);
  return SignatureSchema.parse(await response.json());
}

function upload(signed: Signature, file: Blob) {
  // No Content-Type header: fetch sets the multipart boundary itself.
  const form = new FormData();
  form.set('file', file, 'evidence.png');
  form.set('api_key', signed.apiKey);
  form.set('timestamp', String(signed.timestamp));
  form.set('folder', signed.folder);
  form.set('allowed_formats', signed.allowedFormats);
  form.set('signature', signed.signature);
  return fetch(`https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`, { method: 'POST', body: form });
}

async function expectRejected(name: string, request: Promise<Response>) {
  const response = await request;
  const body = z.object({ error: z.object({ message: z.string() }) }).safeParse(await response.json());
  // Keep only the reason: Cloudinary's message can echo the string to sign.
  const reason = body.success ? body.data.error.message.split('.')[0] : 'no error message';
  process.stdout.write(`${response.ok ? 'FAIL (accepted)' : 'ok (rejected)'}: ${name}: HTTP ${response.status}, ${reason}\n`);
  if (response.ok) process.exitCode = 1;
}

const image = new Blob([PNG], { type: 'image/png' });
const signed = await requestSignature();

const response = await upload(signed, image);
if (!response.ok) throw new Error(`Upload failed with HTTP ${response.status}`);
const { secure_url } = z.object({ secure_url: z.url() }).parse(await response.json());
process.stdout.write(`ok: uploaded ${secure_url}\n`);

await expectRejected('changed folder', upload({ ...signed, folder: 'other-folder' }, image));
await expectRejected('text file named .png', upload(signed, new Blob(['not an image'], { type: 'image/png' })));
const sixMinutesAgo = new Date(Date.now() - 6 * 60 * 1000);
await expectRejected('signature issued 6 minutes ago', upload(signUpload('image/png', sixMinutesAgo), image));
