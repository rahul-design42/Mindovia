import Homework from '../models/Homework';
import Material from '../models/Material';
import SavedItem from '../models/SavedItem';
import Passage from '../modules/exam/models/Passage';
import Question from '../modules/exam/models/Question';
import SharedItem from '../modules/share/SharedItem';
import { deleteFileByUrl } from './cloudinary';

/**
 * Removes files that nothing uses any more. A copied exam, something shared in a chat and what was made from it all
 * point to the same stored file as the original. Call it after the thing that used the file is gone.
 */
export const dropFiles = async (urls: (string | undefined | null)[]) => {
  for (const url of new Set(urls)) {
    if (!url) continue;
    const used = await Promise.all([
      Question.exists({ files: url }), Passage.exists({ files: url }), SharedItem.exists({ files: url }),
      SavedItem.exists({ 'file.url': url }), Homework.exists({ 'file.url': url }), Material.exists({ 'file.url': url })
    ]);
    if (!used.some(Boolean)) await deleteFileByUrl(url);
  }
};
