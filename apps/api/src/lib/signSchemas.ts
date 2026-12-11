import { z } from 'zod';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** The allowed types, each with the one Cloudinary format its signature permits. */
export const FORMAT_BY_MIME = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

export const SignRequestSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp'], 'Only JPEG, PNG and WebP images are allowed'),
  size: z
    .number('size must be a number of bytes')
    .int('size must be a whole number of bytes')
    .positive('The file is empty')
    .max(MAX_UPLOAD_BYTES, 'The file exceeds the 5 MB limit'),
});

export type UploadMimeType = z.infer<typeof SignRequestSchema>['mimeType'];
