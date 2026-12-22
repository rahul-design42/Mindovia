import User from '../models/User';

import Session from '../models/Session';
import EmailCode from '../models/EmailCode';
import Bookmark from '../models/Bookmark';
import mongoose from 'mongoose';
import { deleteImageByUrl } from '../utils/cloudinary';
import InstitutionMember from '../models/InstitutionMember';
import InstitutionJoinRequest from '../models/InstitutionJoinRequest';
import Class from '../models/Class';
import Notification from '../models/Notification';
import Block from '../models/Block';
import QuestionRecord from '../modules/exam/models/QuestionRecord';
import Exam from '../modules/exam/models/Exam';
import ExamAttempt from '../modules/exam/models/ExamAttempt';
import { ExamEngine } from '../modules/exam/services/exam-engine.service';
import { Library } from '../modules/library/library.service';
import { AttendanceService } from '../services/attendance.service';
import { FeesService } from '../services/fees.service';
import { forgetPerson } from '../modules/chat/chat.service';
import { Share } from '../modules/share/share.service';
import { forgetHandedIn } from '../controllers/teaching.controller';
import EducatorProfile from '../models/EducatorProfile';
import Institution from '../models/Institution';

export const runPermanentDeletionJob = async () => {
  const now = new Date();
  console.log(`[Job] Running permanent account deletion cleanup at ${now.toISOString()}`);

  try {
    const usersToDelete = await User.find({
      deletionStatus: 'Pending Deletion',
      recoveryEndsAt: { $lt: now }
    });

    if (usersToDelete.length === 0) {
      console.log('[Job] No accounts scheduled for permanent deletion today.');
      return;
    }

    let done = 0;
    for (const user of usersToDelete) {
      // One account that fails must not stop the rest.
      try {
        console.log(`[Job] Permanently cleaning up user: ${user._id}`);
      
        // Cleanup Bookmarks
        await Bookmark.deleteMany({ user: user._id });
        await Session.deleteMany({ userId: user._id });
        await EmailCode.deleteMany({ userId: user._id });
        // What is the person's alone goes with them: their places in institutions and classes, what they were
        // told, whom they blocked, and their practice history.
        await InstitutionMember.deleteMany({ userId: user._id });
        await InstitutionJoinRequest.deleteMany({ user: user._id });
        await Class.updateMany({ students: user._id }, { $pull: { students: user._id } });
        await Notification.deleteMany({ userId: user._id });
        await Block.deleteMany({ $or: [{ blockerId: user._id }, { blockedUserId: user._id }] });
        await QuestionRecord.deleteMany({ userId: user._id });
        await Library.forget(user._id);

        await EducatorProfile.deleteMany({ userId: user._id });
        // What they wrote and sent in chats, and the homework they handed in, with the files.
        await forgetPerson(user._id);
        await forgetHandedIn(user._id);
        await Share.forget(user._id);
        await AttendanceService.forget(user._id);
        await FeesService.forget(user._id);
        // Their private exams and drafts. Exams given to an institution stay with it.
        for (const e of await Exam.find({ ownerId: user._id, visibility: { $ne: 'institution' } }).select('_id')) await ExamEngine.remove(e._id, user._id);
        // An institution left without its owner is closed for good, and can no longer be reached through them.
        await Institution.updateMany(
          { ownerId: user._id, status: { $nin: ['Closed', 'Rejected'] } },
          { $set: { status: 'Closed' }, $unset: { email: 1, phone: 1, address: 1, director: 1, website: 1, recoveryEndsAt: 1 } }
        );

        // Results in an institution's exams stay with the institution, without a name: the account itself is kept
        // as an empty shell they point to, with everything personal taken out of it.
        // An attempt still open has nobody to finish it.
        for (const a of await ExamAttempt.find({ userId: user._id, submitted: false })) await ExamEngine.finish(a);

        user.email = `deleted_${user._id}@deleted.mindoviaa.com`;
        user.username = `del_${user._id}`;
        user.password = undefined; // Remove password hash
        // While an account waits, its picture is kept aside for a restore. An institution may be using the same one.
        for (const picture of new Set<string>([user.avatar, user.preferences?.originalAvatar].filter(Boolean))) {
          if (!(await Institution.exists({ $or: [{ logo: picture }, { banner: picture }], status: { $ne: 'Closed' } }))) await deleteImageByUrl(picture);
        }
        user.avatar = '';
        user.emailVerified = false;
        user.targetExamination = undefined;
        user.targetYear = undefined;
        user.birthDate = undefined;
        user.suspendedAt = null;
        user.suspendReason = undefined;
        user.preferences = {}; // Remove original name and avatar
        user.displayName = user.globalRole === 'Teacher' ? 'Deleted Teacher' : 'Deleted User';
      
        // Set a flag that this user is permanently scrubbed
        user.deletionStatus = 'Deleted';

        await user.save();
        done++;
      } catch (error) {
        console.error(`[Job] Could not delete account ${user._id}:`, error);
      }
    }

    console.log(`[Job] Successfully scrubbed ${done} of ${usersToDelete.length} accounts.`);
  } catch (error) {
    console.error('[Job] Error running permanent deletion cleanup:', error);
  }
};
