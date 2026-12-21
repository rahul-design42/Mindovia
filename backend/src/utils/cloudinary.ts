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

/**
 * Where uploads go. When one file of a form is refused, multer takes the others away again, but the library then looks for
 * public pictures only and would leave private files behind. A file Cloudinary cannot read is the sender's to change, not our fault.
 */
class Storage extends CloudinaryStorage {
  async _handleFile(req: any, file: any, done: (error?: any, info?: any) => void) {
    await super._handleFile(req, file, (err: any, info: any) =>
      err?.http_code === 400 ? done(new ApiError(400, 'That file could not be read. Choose another one.')) : done(err, info));
  }
  _removeFile(_req: any, file: any, done: (error?: any) => void) {
    void Promise.all([deleteImageByUrl(file.path), deleteFileByUrl(file.path)]).then(() => done());
  }
}

const storage = new Storage({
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

// Class files and files sent in chats are private at Cloudinary: their stored address alone opens nothing. Whoever may
// see a file gets a signed link with the rest of the page (`fileOut`), and that link stops working by itself.
const fileStorage = new Storage({
  cloudinary: cloudinary,
  params: async (_req: unknown, file: Express.Multer.File) => {
    const picture = file.mimetype.startsWith('image/');
    const name = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    // Pictures are kept as pictures. Everything else is kept as it is, and needs its ending to open properly.
    return picture
      ? { folder: 'mindovia/files', type: 'authenticated', resource_type: 'image', public_id: name }
      : { folder: 'mindovia/files', type: 'authenticated', resource_type: 'raw', public_id: `${name}.${FILE_TYPES[file.mimetype]}` };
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

/** Pictures in questions: kept with the other private files, no larger than a screen needs. */
export const uploadPictures = multer({
  storage: new Storage({
    cloudinary: cloudinary,
    params: async () => ({
      folder: 'mindovia/files', type: 'authenticated', resource_type: 'image', allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      transformation: [{ width: 1600, height: 1600, crop: 'limit' }], public_id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    }),
  } as any),
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return cb(null, true);
    cb(new ApiError(400, 'Use a JPG, PNG or WebP picture.'));
  },
});

/** Which file an address is for, whether it is the stored address or a link made from it. */
const fileAt = (url?: string) => {
  const stored = url?.match(/res\.cloudinary\.com\/[^/]+\/(image|raw)\/(upload|authenticated)\/(?:s--[^/]+--\/)?(?:v\d+\/)?(mindovia\/files\/.+)$/i);
  if (stored) {
    const [, kind, type, rest] = stored;
    const [, id, format] = kind === 'image' ? rest.match(/^(.+?)(?:\.([a-z0-9]+))?$/i)! : [, rest, ''];
    return { kind, type, id: id as string, format: format ?? '' };
  }
  const link = url?.match(/api\.cloudinary\.com\/v1_1\/[^/]+\/(image|raw)\/download\?(.+)$/i);
  if (!link) return null;
  const q = new URLSearchParams(link[2]);
  return { kind: link[1], type: q.get('type') ?? '', id: q.get('public_id') ?? '', format: q.get('format') ?? '' };
};
/** Are these two addresses the same file? */
export const sameFile = (a?: string, b?: string) => {
  const [x, y] = [fileAt(a), fileAt(b)];
  return x && y ? x.kind === y.kind && x.id === y.id : a === b;
};

/** What is remembered about a file that was just uploaded. The signature in the address Cloudinary gives would open the file for ever, so it is left out. */
export const storedFile = (file?: Express.Multer.File) =>
  file ? { url: file.path.replace(/\/s--[^/]+--\//, '/'), name: file.originalname.slice(0, 120), type: file.mimetype, size: file.size } : undefined;

const HOUR = 3600;
/**
 * A stored file as it is sent to someone who may see it, with a link that works for one to two hours.
 * Within an hour the link stays the same, so a phone does not fetch the same picture again and again.
 */
export const fileOut = (file: any) => {
  const at = fileAt(file?.url);
  if (!file) return null;
  const out = { url: file.url, name: file.name, type: file.type, size: file.size };
  if (at?.type !== 'authenticated') return out;
  const hour = Math.floor(Date.now() / 1000 / HOUR) * HOUR;
  const url = cloudinary.utils.private_download_url(at.id, at.format, {
    resource_type: at.kind, type: at.type, timestamp: hour, expires_at: hour + 2 * HOUR
  } as any);
  return { ...out, url };
};

/** A picture of a past paper is kept with it, and comes from this server (routes/library.routes.ts). */
const LIBRARY = 'library:';
/** A picture of a question. `key` stays the same while the link changes, so that a device can keep what it has loaded. */
export const pictureOut = (file: any) =>
  file?.url?.startsWith(LIBRARY) ? { url: `/library/pictures/${file.url.slice(LIBRARY.length)}`, key: file.url as string } : (file?.url ? { url: fileOut(file)!.url, key: fileAt(file.url)?.id ?? file.url } : null);

/** Removes a class or chat file this app uploaded. Other addresses are left alone. */
export const deleteFileByUrl = async (url?: string) => {
  const at = fileAt(url);
  if (!at?.id.startsWith('mindovia/files/')) return;
  try {
    await cloudinary.uploader.destroy(at.id, { resource_type: at.kind, type: at.type, invalidate: true });
  } catch (err) {
    console.error('Failed to delete from Cloudinary:', err);
  }
};
