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

        // We DO NOT delete TestAttempts (preserves institutional analytics)
        // We DO NOT delete User completely to preserve referential integrity of messages and assignments.
        // Instead, we scrub all PII (Personally Identifiable Information) from the user document.

        user.email = `deleted_${user._id}@deleted.mindovia.com`;
        user.username = `del_${user._id}`;
        user.password = undefined; // Remove password hash
        await deleteImageByUrl(user.avatar);
        user.avatar = '';
        user.emailVerified = false;
        user.targetExamination = undefined;
        user.targetYear = undefined;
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
