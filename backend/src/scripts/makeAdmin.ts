/** Makes a verified account a Platform Admin:  npm run make-admin -- someone@example.com */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/User';

dotenv.config();

(async () => {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email) throw new Error('Give the email: npm run make-admin -- someone@example.com');
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set');
  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOneAndUpdate(
    { email, emailVerified: true, deletionStatus: 'Active' },
    { globalRole: 'Platform Admin' },
    { new: true }
  );
  if (!user) throw new Error('No verified account has that email. Sign up in the app first.');
  console.log(`${user.displayName} is now a Platform Admin on ${mongoose.connection.host}.`);
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
