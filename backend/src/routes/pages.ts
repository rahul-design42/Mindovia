import { Router } from 'express';
import asyncHandler from '../utils/asyncHandler';
import { Platform } from '../modules/admin/platform.service';

/*
 * The three public web pages an app store asks for, served by this server itself:
 * /privacy, /terms and /delete-account. Their addresses go into the store listing, and the app links to them from Help.
 * The contact address on them is the support email set in Platform settings.
 */

const UPDATED = '19 December 2026';

const page = (title: string, body: string, contact: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Mindovia</title>
<style>
  body { margin: 0; background: #FFF4D6; color: #1A1A1A; font: 17px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 720px; margin: 0 auto; padding: 32px 20px 64px; }
  h1 { font-size: 32px; line-height: 1.2; margin: 0 0 4px; }
  h2 { font-size: 21px; margin: 32px 0 8px; }
  p, li { margin: 0 0 10px; }
  ul, ol { padding-left: 22px; }
  .soft { color: #4A4436; font-size: 15px; }
  nav { margin-top: 40px; padding-top: 16px; border-top: 2px solid #1A1A1A; font-size: 15px; }
  a { color: #4A2FE0; }
</style>
</head>
<body>
<main>
<h1>${title}</h1>
<p class="soft">Mindovia · last updated ${UPDATED}</p>
${body}
<h2>Contact</h2>
<p>${contact ? `Write to <a href="mailto:${contact}">${contact}</a>.` : 'Use Help in the app.'}</p>
<nav><a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/delete-account">Delete your account</a></nav>
</main>
</body>
</html>`;

const PRIVACY = `
<p>Mindovia is an app for preparing for exams, alone or with a school, college or coaching centre. This page says what the app keeps about you, why, and what you can do about it.</p>

<h2>What we keep</h2>
<ul>
<li><b>Your account:</b> your name, username, email address and, if you add one, a profile picture and your exam goal. Your password is stored only as a scrambled value that cannot be read back.</li>
<li><b>Your institutions:</b> the institutions and classes you join or ask to join, and your role in them.</li>
<li><b>Your study work:</b> exams you make, your answers and results, practice and revision history, homework you hand in, and notes or files you share.</li>
<li><b>Your messages:</b> chats and group messages. Their text is stored encrypted on our servers. Files you attach are stored with our file host.</li>
<li><b>Your devices:</b> a record of each device that is signed in, so you can see them and sign them out.</li>
<li><b>Problems:</b> when the app fails, a short technical report (the error, the screen, the app version and the kind of device) so we can fix it.</li>
<li><b>Reports:</b> if you report a person, a message or an institution, we keep the report and, for a message, a copy of that message.</li>
</ul>
<p>We do not collect your location, your contacts, or advertising identifiers. The app shows no advertising and we do not sell your information.</p>

<h2>Who can see it</h2>
<ul>
<li>People in your institutions see your name, username and picture. The people who run an institution you join, or ask to join, also see your email address.</li>
<li>Your teachers see your exam results and homework in their classes.</li>
<li>People you chat with see your messages, when you are online and when you were last seen. People outside your institutions can only send you a request, and you can turn that off in Chat settings.</li>
<li>Mindovia’s platform admins can see account details, and the content of a message only when someone reports it.</li>
</ul>

<h2>Companies that process it for us</h2>
<p>We use other companies to run the service. They handle your information only to provide it: a hosting provider for our server, MongoDB Atlas for the database, Cloudinary for pictures and files, and Brevo to send email such as sign-in codes.</p>

<h2>How long we keep it</h2>
<ul>
<li>Your account and work are kept until you delete your account. What is erased then, and what stays without your name, is on <a href="/delete-account">Delete your account</a>.</li>
<li>Notifications are removed after 60 days, and error reports 60 days after they last happened.</li>
<li>A sign-up whose email is never confirmed is removed after one hour.</li>
</ul>

<h2>Your choices</h2>
<ul>
<li>Change your name, picture and other details in Profile.</li>
<li>See and sign out your devices in Profile, under Account and security.</li>
<li>Block a person, or refuse messages from outside your institutions, in Chat settings.</li>
<li>Delete your account: see <a href="/delete-account">Delete your account</a>.</li>
</ul>

<h2>Children</h2>
<p>Students of any school age may use Mindovia through their school or coaching centre. If you are a parent or guardian and want a child’s account removed, write to us.</p>

<h2>Changes</h2>
<p>If this page changes in a way that matters, we will say so in the app.</p>`;

const TERMS = `
<p>These are the rules for using Mindovia. By making an account you agree to them.</p>

<h2>Your account</h2>
<ul>
<li>Give a real email address and keep your password to yourself. You are responsible for what is done with your account.</li>
<li>One person, one account. An institution uses its own institution account.</li>
</ul>

<h2>Institutions</h2>
<ul>
<li>We check every new institution before it opens. We may refuse one, or suspend one that breaks these rules.</li>
<li>An institution decides who joins it, what its teachers may do, and what it shares with its students. It is responsible for the exams, notes and notices it publishes.</li>
</ul>

<h2>What is not allowed</h2>
<ul>
<li>Harassing, threatening or bullying anyone.</li>
<li>Spam, scams, or pretending to be someone else or an institution you do not represent.</li>
<li>Sharing material that is sexual, hateful or violent, or that you have no right to share.</li>
<li>Cheating in an exam, or helping others cheat.</li>
<li>Trying to break into the service, overload it, or collect other people’s information.</li>
</ul>
<p>You can report a person, a message or an institution from inside the app. We may remove content and suspend accounts or institutions that break these rules.</p>

<h2>Your content</h2>
<p>What you make stays yours. You allow us to store it and show it to the people you share it with, which is what the app is for.</p>

<h2>The service</h2>
<p>We work to keep Mindovia running and correct, but we cannot promise it will never fail. It is provided as it is. Exam results in the app are for study and do not replace an official result.</p>

<h2>Leaving</h2>
<p>You can delete your account at any time: see <a href="/delete-account">Delete your account</a>.</p>

<h2>Changes</h2>
<p>If these rules change in a way that matters, we will say so in the app.</p>`;

const DELETE = `
<p>You can delete your Mindovia account, and what belongs to it, yourself.</p>

<h2>In the app</h2>
<ol>
<li>Open <b>Profile</b>.</li>
<li>Open <b>Account and security</b>.</li>
<li>Choose <b>Delete my account</b> and confirm with your password.</li>
</ol>

<h2>What happens next</h2>
<ul>
<li>Your account waits <b>7 days</b> (30 days for the owner of an institution). If you sign in again during that time you can restore it.</li>
<li>After that it is erased for good: your name, username, email address, password and picture, your places in institutions and classes, your practice history, your notifications and your devices.</li>
<li>Work you did for an institution (exam results and homework you handed in) stays with that institution without your name, shown as from a deleted user. Messages you sent stay in other people’s chats the same way.</li>
<li>If you own an institution, deleting your account closes it too. The app asks you to confirm this.</li>
</ul>

<h2>If you cannot sign in</h2>
<p>Write to us from the email address of the account and ask for it to be deleted. We will confirm it is yours and delete it.</p>`;

const router = Router();
const show = (title: string, body: string) =>
    asyncHandler(async (_req, res) => {
        const { supportEmail } = await Platform.settings();
        res.type('html').send(page(title, body, supportEmail));
    });
router.get('/privacy', show('Privacy policy', PRIVACY));
router.get('/terms', show('Terms of use', TERMS));
router.get('/delete-account', show('Delete your account', DELETE));

export default router;
