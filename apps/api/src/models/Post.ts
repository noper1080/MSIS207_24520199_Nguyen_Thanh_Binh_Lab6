import { model, Schema, type Types } from 'mongoose';

export interface PostFields {
  authorUid: string;
  username: string;
  caption: string;
  mediaUrl: string;
  createdAt: Date;
  updatedAt: Date;
}

const postSchema = new Schema<PostFields>(
  {
    authorUid: { type: String, required: true },
    username: { type: String, required: true },
    caption: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
    // CDN URL only: file bytes never reach this database.
    mediaUrl: { type: String, required: true },
  },
  { timestamps: true },
);

postSchema.index({ createdAt: -1 });
postSchema.index({ authorUid: 1, createdAt: -1 });

export const Post = model<PostFields>('Post', postSchema);

/** The one JSON shape for responses and Pusher payloads. It must match PostSchema in the web app. */
export function toPostDTO(post: PostFields & { _id: Types.ObjectId }) {
  return {
    _id: post._id.toString(),
    authorUid: post.authorUid,
    username: post.username,
    caption: post.caption,
    mediaUrl: post.mediaUrl,
    createdAt: post.createdAt.toISOString(),
  };
}
