/**
 * Makes a verified account a Platform Admin:  npm run make-admin -- someone@example.com
 * It works in the database DB_NAME in .env names. For the live one:  DB_NAME=<live name> npm run make-admin -- someone@example.com
 */
import mongoose from 'mongoose';
import { connectDB } from '../config/db';
import User from '../models/User';

(async () => {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email) throw new Error('Give the email: npm run make-admin -- someone@example.com');
  await connectDB();
  const user = await User.findOneAndUpdate(
    { email, emailVerified: true, deletionStatus: 'Active' },
    { globalRole: 'Platform Admin' },
    { new: true }
  );
  if (!user) throw new Error('No verified account has that email. Sign up in the app first.');
  console.log(`${user.displayName} is now a Platform Admin in ${mongoose.connection.name}.`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
