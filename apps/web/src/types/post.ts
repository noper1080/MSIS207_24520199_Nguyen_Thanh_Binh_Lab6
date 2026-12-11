import { z } from 'zod';

/** One post as sent by the API and by Pusher. It must match toPostDTO in apps/api. */
export const PostSchema = z.object({
  _id: z.string(),
  authorUid: z.string(),
  username: z.string(),
  caption: z.string(),
  mediaUrl: z.url(),
  createdAt: z.iso.datetime(),
});

export type Post = z.infer<typeof PostSchema>;
