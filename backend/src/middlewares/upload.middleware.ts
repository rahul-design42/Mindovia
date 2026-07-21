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

export const upload = multer({ storage: storage });
