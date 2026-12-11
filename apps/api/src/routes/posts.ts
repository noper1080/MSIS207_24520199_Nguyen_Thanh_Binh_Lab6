import { Router } from 'express';
import { env } from '../env';
import { HttpError } from '../lib/httpError';
import { createPostSchema } from '../lib/postSchemas';
import { verifyFirebaseToken } from '../middleware/verifyFirebaseToken';
import { Post, toPostDTO } from '../models/Post';

const CreatePostSchema = createPostSchema(env.CLOUDINARY_CLOUD_NAME);

export const postsRouter = Router();

postsRouter.get('/', async (_req, res) => {
  const posts = await Post.find().sort({ createdAt: -1 }).limit(20).lean();
  res.json(posts.map(toPostDTO));
});

// Writes to MongoDB only: the change stream broadcasts the insert.
postsRouter.post('/', verifyFirebaseToken, async (req, res) => {
  if (!req.user) throw new HttpError(401, 'Unauthorized');
  const { caption, mediaUrl } = CreatePostSchema.parse(req.body);
  const post = await Post.create({
    authorUid: req.user.uid,
    username: req.user.username,
    caption,
    mediaUrl,
  });
  res.status(201).json(toPostDTO(post));
});
