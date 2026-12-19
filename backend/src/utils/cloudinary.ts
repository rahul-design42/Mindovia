import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import multer from 'multer';
import dotenv from 'dotenv';
import ApiError from './ApiError';

dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'mindovia/avatars',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    // Profile pictures and logos are shown small, so nothing bigger is kept.
    transformation: [{ width: 800, height: 800, crop: 'limit' }],
  } as any,
});

export const uploadAvatar = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB per image
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return cb(null, true);
    cb(new ApiError(400, 'Use a JPG, PNG or WebP picture.'));
  },
});

/** Removes a picture this app uploaded. Other addresses are left alone. */
export const deleteImageByUrl = async (url?: string) => {
  // .../upload/v1700000000/mindovia/avatars/name.jpg  ->  mindovia/avatars/name
  const publicId = url?.match(/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:v\d+\/)?(.+)\.[a-z0-9]+$/i)?.[1];
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.error('Failed to delete from Cloudinary:', err);
  }
};

// Files of a class: notes, homework sheets and what students hand in.
const FILE_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'text/plain': 'txt',
};
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

const fileStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (_req: unknown, file: Express.Multer.File) => {
    const picture = file.mimetype.startsWith('image/');
    const name = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    // Pictures are kept as pictures. Everything else is kept as it is, and needs its ending to open properly.
    return picture
      ? { folder: 'mindovia/files', resource_type: 'image', public_id: name }
      : { folder: 'mindovia/files', resource_type: 'raw', public_id: `${name}.${FILE_TYPES[file.mimetype]}` };
  },
} as any);

/** A PDF, picture or office file of up to 10 MB. */
export const uploadFile = multer({
  storage: fileStorage,
  limits: { fileSize: MAX_FILE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (FILE_TYPES[file.mimetype]) return cb(null, true);
    cb(new ApiError(400, 'Use a PDF, a picture, or a Word, PowerPoint, Excel or text file.'));
  },
});

/** What is remembered about a file that was just uploaded. */
export const storedFile = (file?: Express.Multer.File) =>
  file ? { url: file.path, name: file.originalname.slice(0, 120), type: file.mimetype, size: file.size } : undefined;

/** Removes a class file this app uploaded. Other addresses are left alone. */
export const deleteFileByUrl = async (url?: string) => {
  const found = url?.match(/res\.cloudinary\.com\/[^/]+\/(image|raw)\/upload\/(?:v\d+\/)?(mindovia\/files\/.+)$/i);
  if (!found) return;
  const [, kind, rest] = found;
  try {
    await cloudinary.uploader.destroy(kind === 'raw' ? rest : rest.replace(/\.[a-z0-9]+$/i, ''), { resource_type: kind });
  } catch (err) {
    console.error('Failed to delete from Cloudinary:', err);
  }
};
