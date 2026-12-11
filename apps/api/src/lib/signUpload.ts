import { v2 as cloudinary } from 'cloudinary';
import { env } from '../env';
import { FORMAT_BY_MIME, type UploadMimeType } from './signSchemas';

const UPLOAD_FOLDER = 'evidence-feed';

// Cloudinary accepts a signature for 60 minutes after `timestamp` and has no shorter setting.
// Dating it 55 minutes back leaves about 5 minutes (needs an accurate server clock).
const BACKDATE_SECONDS = 55 * 60;

/** Signs one upload. The client must send exactly these parameters, or the signature breaks. */
export function signUpload(mimeType: UploadMimeType, now = new Date()) {
  const timestamp = Math.floor(now.getTime() / 1000) - BACKDATE_SECONDS;
  const allowedFormats = FORMAT_BY_MIME[mimeType];
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder: UPLOAD_FOLDER, allowed_formats: allowedFormats },
    env.CLOUDINARY_API_SECRET,
  );
  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    timestamp,
    folder: UPLOAD_FOLDER,
    signature,
    allowedFormats,
  };
}
