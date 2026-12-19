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
