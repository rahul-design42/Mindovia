import User from '../models/User';

import Bookmark from '../models/Bookmark';
import mongoose from 'mongoose';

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

    for (const user of usersToDelete) {
      console.log(`[Job] Permanently cleaning up user: ${user._id}`);
      
      // Cleanup Bookmarks
      await Bookmark.deleteMany({ user: user._id });

      // We DO NOT delete TestAttempts (preserves institutional analytics)
      // We DO NOT delete User completely to preserve referential integrity of messages and assignments.
      // Instead, we scrub all PII (Personally Identifiable Information) from the user document.

      user.email = `deleted_${user._id}@deleted.mindovia.com`;
      user.username = `deleted_${user._id}`;
      user.password = undefined; // Remove password hash
      user.avatar = '';
      user.preferences = {}; // Remove original name and avatar
      user.displayName = user.globalRole === 'Teacher' ? 'Deleted Teacher' : 'Deleted User';
      
      // Set a flag that this user is permanently scrubbed
      user.deletionStatus = 'Deleted';

      await user.save();
    }

    console.log(`[Job] Successfully scrubbed ${usersToDelete.length} accounts.`);
  } catch (error) {
    console.error('[Job] Error running permanent deletion cleanup:', error);
  }
};
