import { Router } from 'express';
import { SignRequestSchema } from '../lib/signSchemas';
import { signUpload } from '../lib/signUpload';
import { verifyFirebaseToken } from '../middleware/verifyFirebaseToken';

export const mediaRouter = Router();

// `size` is what the client declares: Cloudinary has no signed size limit (see README).
mediaRouter.post('/sign', verifyFirebaseToken, (req, res) => {
  const { mimeType } = SignRequestSchema.parse(req.body);
  res.json(signUpload(mimeType));
});
