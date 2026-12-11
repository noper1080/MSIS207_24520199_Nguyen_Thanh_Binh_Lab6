import { z } from 'zod';

/** Only known fields survive parsing, so an author sent by the client is dropped. */
export function createPostSchema(cloudName: string) {
  const allowedPrefix = `https://res.cloudinary.com/${cloudName}/`;

  return z.object({
    caption: z
      .string('Caption is required')
      .trim()
      .min(1, 'Caption is required')
      .max(500, 'Caption can have at most 500 characters'),
    mediaUrl: z
      .string('mediaUrl is required')
      // Compare the normalized URL: "/<cloud>/../other/" must not pass as our own cloud.
      .refine((value) => URL.canParse(value) && new URL(value).href.startsWith(allowedPrefix), {
        error: 'mediaUrl must be an image URL from the upload service',
      })
      .transform((value) => new URL(value).href),
  });
}
