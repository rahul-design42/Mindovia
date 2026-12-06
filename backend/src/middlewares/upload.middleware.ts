import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { CloudinaryStorage } from 'multer-storage-cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req, file) => {
    let folder = 'chat-app/documents';
    let resource_type = 'auto';

    if (file.mimetype === 'application/pdf') {
        folder = 'banani/papers';
        resource_type = 'raw';
    } else if (file.mimetype.startsWith('image/')) {
        folder = 'chat-app/images';
    } else if (file.mimetype.startsWith('video/')) {
        folder = 'chat-app/videos';
        resource_type = 'video';
    } else if (file.mimetype.startsWith('audio/')) {
        folder = 'chat-app/audio';
        resource_type = 'video'; // Cloudinary treats audio as video for some formats
    } else {
        folder = 'chat-app/documents';
        resource_type = 'raw';
    }

    return {
      folder: folder,
      resource_type: resource_type,
      public_id: `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9]/g, '_')}`
    };
  },
});

// Allow-list of mimetypes accepted for chat/document/paper uploads. This blocks
// executables and script-bearing formats (e.g. .html, .svg with embedded
// <script>, .exe, .sh) that could otherwise be stored and served back by
// Cloudinary and executed in whatever context later loads them.
const ALLOWED_MIMETYPES = new Set([
  'application/pdf',
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/quicktime', 'video/webm',
  'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/x-m4a',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain', 'text/csv',
]);

export const upload = multer({
  storage: storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB per file
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIMETYPES.has(file.mimetype)) {
      return cb(new Error(`File type '${file.mimetype}' is not allowed.`));
    }
    cb(null, true);
  }
});
