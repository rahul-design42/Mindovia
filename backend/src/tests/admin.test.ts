import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';

process.env.JWT_SECRET = 'test-secret';
process.env.ENCRYPTION_KEY = 'ab'.repeat(32);
process.env.NODE_ENV = 'development'; // emails go to the log, where this test reads the codes
// Empty, not deleted: dotenv would put the real values from .env back and the tests would send real email.
process.env.BREVO_API_KEY = '';
process.env.MAIL_FROM = '';
for (const k of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) process.env[k] = 'test';

import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';

let db: MongoMemoryReplSet;
let server: http.Server;
let base = '';
let User: any, EmailCode: any;
const mails: string[] = [];
const realLog = console.log;

const call = async (method: string, path: string, body?: unknown, token?: string) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const json: any = await res.json();
  return { status: res.status, message: json.message as string, data: json.data, raw: JSON.stringify(json) };
};
const codeFor = (email: string) => {
  const mail = [...mails].reverse().find((m) => m.includes(`To: ${email}`));
  return mail?.match(/code is (\d{6})/)?.[1] ?? '';
};
const letResend = () => EmailCode.updateMany({}, { sentAt: new Date(0) });
const PASSWORD = 'long-enough-1';
const signUp = async (name: string, role = 'student') => {
  const email = `${name}@example.com`;
  const r = await call('POST', '/auth/register', { role, displayName: name, username: name, email, password: PASSWORD, birthDate: '2000-01-01', agree: true });
  assert.equal(r.status, 201, r.raw);
  const v = await call('POST', '/auth/verify-email', { verifyToken: r.data.verifyToken, code: codeFor(email) });
  assert.equal(v.status, 200, v.raw);
  return { email, token: v.data.token as string, id: v.data.user._id as string };
};

before(async () => {
  console.log = (...a) => void mails.push(a.join(' '));
  db = await MongoMemoryReplSet.create({
    replSet: { count: 1 }, binary: { version: '7.0.14', os: { os: 'linux', dist: 'debian', release: '12' } as any }
  });
  await mongoose.connect(db.getUri('test'));
  const app = (await import('../app')).default;
  User = (await import('../models/User')).default;
  EmailCode = (await import('../models/EmailCode')).default;
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as any).port}/api`;
});
after(async () => {
  server.close();
  await mongoose.disconnect();
  await db.stop();
  console.log = realLog;
});

// One approved institution: an owner, two teachers, three students and someone outside it.
const st = async (m: string, p: string, body: unknown, who: { token: string }) => (await call(m, p, body, who.token)).status;

const setUp = async () => {
  // Each test starts from nothing, so the same names can be used again.
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
  const Institution = (await import('../models/Institution')).default;
  const Member = (await import('../models/InstitutionMember')).default;
  const [owner, tea, tea2, s1, s2, s3, out] = await Promise.all(['olga', 'tess', 'theo', 'sid', 'sal', 'sky', 'otto'].map((n) => signUp(n)));
  const place = await Institution.create({ name: 'Oak School', institutionType: 'School', slug: 'oak', ownerId: owner.id, status: 'Active', studentJoinCode: 'OAKST123', teacherJoinCode: 'OAKTE123' });
  const id = String(place._id);
  await Member.create([[owner, 'Owner'], [tea, 'Teacher'], [tea2, 'Teacher'], [s1, 'Student'], [s2, 'Student'], [s3, 'Student']]
    .map(([u, role]: any) => ({ institutionId: id, userId: u.id, role, status: 'Active' })));
  return { id, owner, tea, tea2, s1, s2, s3, out };
};

const adm = (m: string, p: string, body: unknown, who: { token: string }) => call(m, `/admin${p}`, body, who.token);
const login = (name: string) => call('POST', '/auth/login', { identifier: name, password: PASSWORD });
const bell = async (who: any) => ((await call('GET', '/notifications', undefined, who.token)).data.items as any[]).map((n) => n.title);
/** The usual institution, with its owner turned into the platform admin "boss" and one more outsider. */
const withBoss = async () => {
  const all = await setUp();
  const boss = await signUp('boss');
  await User.updateOne({ username: 'boss' }, { globalRole: 'Platform Admin' });
  return { ...all, boss };
};

test('accounts: only admins; suspend, restore, sign out, the admin team', async () => {
  const { boss, tea, s1, s2 } = await withBoss();
  // Nobody else gets in, signed in or not.
  for (const p of ['/overview', '/users', `/users/${s1.id}`, '/institutions', '/exams', '/reports', '/errors', '/settings', '/activity']) {
    assert.equal((await adm('GET', p, undefined, tea)).status, 403, p);
  }
  assert.equal((await call('GET', '/admin/overview')).status, 401);
  assert.equal((await adm('POST', `/users/${s1.id}/suspend`, { reason: 'because' }, tea)).status, 403);
  assert.equal((await adm('PUT', `/users/${tea.id}/admin`, { on: true }, tea)).status, 403);

  const home = (await adm('GET', '/overview', undefined, boss)).data;
  assert.deepEqual([home.stats.students, home.stats.institutions, home.stats.suspended, home.waiting.reports, home.newest.length], [7, 1, 0, 0, 4]);
  const found = (await adm('GET', '/users?q=SID', undefined, boss)).data;
  assert.deepEqual([found.total, found.users[0].username, found.users[0].suspended], [1, 'sid', false]);
  assert.equal((await adm('GET', '/users?role=Platform%20Admin', undefined, boss)).data.total, 1);
  let one = (await adm('GET', `/users/${s1.id}`, undefined, boss)).data;
  assert.deepEqual([one.memberships.map((m: any) => [m.name, m.role]), one.counts.devices, one.can], [[['Oak School', 'Student']], 1, { suspend: true, restore: false, signOut: true, makeAdmin: true, removeAdmin: false }]);
  assert.equal((await adm('GET', '/users/nope', undefined, boss)).status, 404);

  // Suspending needs a reason, and never oneself.
  assert.equal((await adm('POST', `/users/${s1.id}/suspend`, { reason: '' }, boss)).status, 400);
  assert.equal((await adm('POST', `/users/${boss.id}/suspend`, { reason: 'testing' }, boss)).status, 400);
  assert.equal((await adm('POST', `/users/${s1.id}/suspend`, { reason: 'Spamming classmates' }, boss)).status, 200);
  assert.equal((await adm('POST', `/users/${s1.id}/suspend`, { reason: 'Again' }, boss)).status, 400);
  // Signed out at once, and cannot come back in; told why.
  assert.equal((await call('GET', '/users/profile', undefined, s1.token)).status, 401);
  const refused = await login('sid');
  assert.deepEqual([refused.status, refused.message], [403, 'This account is suspended. Reason: Spamming classmates']);
  assert.ok(mails.some((m) => m.includes('To: sid@example.com') && m.includes('Spamming classmates')), 'told by email');
  // Nobody can start a chat with a suspended account.
  assert.equal((await call('POST', '/chat/conversations/direct', { userId: s1.id }, s2.token)).status, 404);
  one = (await adm('GET', `/users/${s1.id}`, undefined, boss)).data;
  assert.deepEqual([one.suspended, one.suspendReason, one.counts.devices, one.can.restore, one.can.makeAdmin], [true, 'Spamming classmates', 0, true, false]);
  assert.deepEqual([(await adm('GET', '/users?state=suspended', undefined, boss)).data.total, (await adm('GET', '/overview', undefined, boss)).data.stats.suspended], [1, 1]);
  assert.equal((await adm('POST', `/users/${s1.id}/restore`, {}, boss)).status, 200);
  assert.equal((await adm('POST', `/users/${s1.id}/restore`, {}, boss)).status, 400);
  const back = await login('sid');
  assert.equal(back.status, 200);

  // Signing someone out leaves the account alone.
  assert.equal((await adm('POST', `/users/${s1.id}/sign-out`, {}, boss)).data.devices, 1);
  assert.deepEqual([(await call('GET', '/users/profile', undefined, back.data.token)).status, (await login('sid')).status], [401, 200]);
  assert.equal((await adm('POST', `/users/${boss.id}/sign-out`, {}, boss)).status, 400);

  // The admin team: added, then removed by someone else, back to what they were. Nobody removes themselves.
  assert.equal((await adm('PUT', `/users/${tea.id}/admin`, { on: true }, boss)).data.globalRole, 'Platform Admin');
  assert.equal((await call('GET', '/users/profile', undefined, tea.token)).status, 401, 'signs in again');
  const tess = (await login('tess')).data;
  assert.equal(tess.user.globalRole, 'Platform Admin');
  assert.equal((await adm('GET', '/overview', undefined, tess)).status, 200);
  assert.equal((await adm('POST', `/users/${boss.id}/suspend`, { reason: 'Coup' }, tess)).status, 403, 'not another admin');
  assert.equal((await adm('PUT', `/users/${tess.user._id}/admin`, { on: false }, tess)).status, 400);
  assert.equal((await adm('PUT', `/users/${tea.id}/admin`, { on: false }, boss)).data.globalRole, 'Student');
  assert.equal((await adm('GET', '/overview', undefined, tess)).status, 401);
  // An institution's own account is never a platform admin.
  await User.updateOne({ username: 'olga' }, { globalRole: 'Institution Admin' });
  assert.equal((await adm('PUT', `/users/${(await User.findOne({ username: 'olga' }))._id}/admin`, { on: true }, boss)).status, 400);
  const olga = (await adm('GET', `/users/${(await User.findOne({ username: 'olga' }))._id}`, undefined, boss)).data;
  assert.deepEqual([olga.institution.name, olga.can.makeAdmin], ['Oak School', false]);

  const said = ((await adm('GET', '/activity', undefined, boss)).data as any[]).map((a) => a.text).reverse();
  assert.deepEqual(said, [
    'Suspended sid: Spamming classmates', 'Restored sid', 'Signed sid out of 1 device', 'Added tess to the admin team', 'Removed tess from the admin team'
  ]);
});

test('institutions and exams: listed, suspended, taken down', async () => {
  const { id, boss, owner, tea, s1, out } = await withBoss();
  const Exam = (await import('../modules/exam/models/Exam')).default;
  const list = (await adm('GET', '/institutions?q=oak', undefined, boss)).data;
  assert.deepEqual([list.total, list.institutions[0].name, list.institutions[0].members, list.institutions[0].status], [1, 'Oak School', 6, 'Active']);
  assert.equal((await adm('GET', '/institutions?status=Suspended', undefined, boss)).data.total, 0);
  let place = (await adm('GET', `/institutions/${id}`, undefined, boss)).data;
  assert.deepEqual([place.owner.displayName, place.counts.students, place.counts.teachers, place.can], ['olga', 3, 3, { suspend: true, restore: false }]);

  // Suspended: nobody new gets in, it is not found, and its owner is told why. Its people stay.
  assert.equal((await adm('POST', `/institutions/${id}/suspend`, { reason: 'x' }, boss)).status, 400);
  assert.equal((await adm('POST', `/institutions/${id}/suspend`, { reason: 'Fake school' }, boss)).data.status, 'Suspended');
  assert.equal((await adm('POST', `/institutions/${id}/suspend`, { reason: 'Fake school' }, boss)).status, 400);
  assert.notEqual((await call('POST', '/institutions/join', { joinCode: 'OAKST123' }, out.token)).status, 201);
  assert.equal((await call('GET', '/institutions/discover', undefined, out.token)).data.length, 0);
  assert.deepEqual(await bell(owner), ['Oak School is suspended']);
  assert.equal((await call('POST', '/announcements', { institutionId: id, title: 'Hi', message: 'Hello all' }, owner.token)).status, 403);
  place = (await adm('GET', `/institutions/${id}`, undefined, boss)).data;
  assert.deepEqual([place.status, place.reviewNote, place.can], ['Suspended', 'Fake school', { suspend: false, restore: true }]);
  assert.equal((await adm('POST', `/institutions/${id}/restore`, {}, boss)).data.status, 'Active');
  assert.equal((await call('GET', '/institutions/discover', undefined, out.token)).data.length, 1);

  // Exams published to institutions are listed; a person's own are not.
  const shared: any = await Exam.create({ title: 'Unit test 1', status: 'published', visibility: 'institution', examCategory: 'INSTITUTION', institutionId: id, ownerId: tea.id, totalQuestions: 5 });
  await Exam.create({ title: 'My own practice', status: 'published', visibility: 'private', ownerId: s1.id });
  const exams = (await adm('GET', '/exams', undefined, boss)).data;
  assert.deepEqual([exams.total, exams.exams.map((e: any) => [e.title, e.owner, e.institution, e.removed])], [1, [['Unit test 1', 'tess', 'Oak School', false]]]);
  const seen = async (who: any) => ((await call('GET', `/exams/space/${id}`, undefined, who.token)).data as any[]).map((e) => e.title);
  assert.deepEqual(await seen(s1), ['Unit test 1']);
  // Taken down: students no longer get it, its owner is told, and it can be put back.
  assert.equal((await adm('POST', `/exams/${shared._id}/remove`, {}, boss)).status, 400);
  assert.equal((await adm('POST', `/exams/${shared._id}/remove`, { reason: 'Copied paper' }, boss)).data.removed, true);
  assert.deepEqual([await seen(s1), await bell(tea)], [[], ['Mindoviaa removed your exam “Unit test 1”']]);
  assert.deepEqual([(await adm('GET', '/exams?state=removed', undefined, boss)).data.exams[0].reason, (await adm('GET', '/overview', undefined, boss)).data.stats.exams], ['Copied paper', 0]);
  assert.equal((await adm('POST', `/exams/${shared._id}/restore`, {}, boss)).data.removed, false);
  assert.deepEqual(await seen(s1), ['Unit test 1']);
});

test('reports: made by people, answered by admins', async () => {
  const { id, boss, tea, s1, s2, s3, out } = await withBoss();
  const report = (who: any, body: object) => call('POST', '/reports', body, who.token);
  const open = async () => (await adm('GET', '/reports', undefined, boss)).data as any[];

  // A person: not oneself, a reason is needed, and saying it twice is one report.
  assert.equal((await report(s1, { kind: 'user', targetId: s1.id, reason: 'spam' })).status, 400);
  assert.equal((await report(s1, { kind: 'user', targetId: s2.id, reason: 'rude' })).status, 400);
  assert.equal((await report(s1, { kind: 'user', targetId: s2.id, reason: 'other', description: '' })).status, 400);
  assert.equal((await call('POST', '/reports', { kind: 'user', targetId: s2.id, reason: 'spam' })).status, 401);
  const first = await report(s1, { kind: 'user', targetId: s2.id, reason: 'harassment', description: 'Keeps calling me names' });
  assert.equal(first.status, 201);
  assert.equal((await report(s1, { kind: 'user', targetId: s2.id, reason: 'spam' })).data._id, first.data._id);

  // A message: only one the reporter received. What it said is kept with the report.
  const chatId = (await call('POST', '/chat/conversations/direct', { userId: s3.id }, s2.token)).data._id;
  const bad = (await call('POST', `/chat/conversations/${chatId}/messages`, { text: 'Buy answers for 500' }, s2.token)).data;
  assert.equal((await report(s1, { kind: 'message', targetId: bad._id, reason: 'cheating' })).status, 404, 'not in that chat');
  assert.equal((await report(s2, { kind: 'message', targetId: bad._id, reason: 'cheating' })).status, 400, 'not one’s own');
  assert.equal((await report(s3, { kind: 'message', targetId: bad._id, reason: 'cheating' })).status, 201);
  assert.equal((await report(out, { kind: 'institution', targetId: id, reason: 'fake', description: 'Not a real school' })).status, 201);
  assert.equal((await report(out, { kind: 'institution', targetId: s1.id, reason: 'fake' })).status, 404);

  let list = await open();
  assert.deepEqual(list.map((r) => [r.kind, r.reporter.displayName, r.about.name, r.reason, r.snapshot, r.times]), [
    ['user', 'sid', 'sal', 'harassment', '', 2], ['message', 'sky', 'sal', 'cheating', 'Buy answers for 500', 2], ['institution', 'otto', 'Oak School', 'fake', '', 1]
  ]);
  assert.equal((await adm('GET', '/overview', undefined, boss)).data.waiting.reports, 3);
  assert.equal((await adm('GET', '/reports', undefined, tea)).status, 403);

  // Dismissed: the reporter hears, nothing else happens.
  assert.equal((await adm('POST', `/reports/${list[2]._id}/resolve`, { action: 'remove' }, boss)).status, 400, 'only a message is removed');
  assert.deepEqual((await adm('POST', `/reports/${list[2]._id}/resolve`, { action: 'dismiss' }, boss)).data, { resolved: 1, resolution: 'dismissed' });
  assert.deepEqual(await bell(out), ['We looked at your report']);
  assert.equal((await adm('POST', `/reports/${list[2]._id}/resolve`, { action: 'dismiss' }, boss)).status, 404);

  // Removed: the message is gone for everyone in the chat.
  assert.deepEqual((await adm('POST', `/reports/${list[1]._id}/resolve`, { action: 'remove' }, boss)).data, { resolved: 1, resolution: 'removed' });
  const now = (await call('GET', `/chat/conversations/${chatId}/messages`, undefined, s3.token)).data.messages[0];
  assert.deepEqual([now.deleted, now.text], [true, '']);

  // Suspended: needs a reason, suspends the person, and answers every open report about them.
  await report(s3, { kind: 'user', targetId: s2.id, reason: 'spam' });
  assert.equal((await adm('POST', `/reports/${list[0]._id}/resolve`, { action: 'suspend' }, boss)).status, 400);
  assert.deepEqual((await adm('POST', `/reports/${list[0]._id}/resolve`, { action: 'suspend', reason: 'Harassing classmates' }, boss)).data, { resolved: 2, resolution: 'suspended' });
  assert.equal((await login('sal')).status, 403);
  assert.deepEqual([(await open()).length, (await adm('GET', '/reports?status=resolved', undefined, boss)).data.length], [0, 4]);
  assert.deepEqual(await bell(s1), ['We looked at your report']);
});

test('errors, switches, announcements and the public pages', async () => {
  const { boss, tea, s1, out } = await withBoss();
  const ErrorReport = (await import('../models/ErrorReport')).default;
  const crash = (token?: string, n = 7) => call('POST', '/errors', { message: `Cannot read property 'title' of undefined (item ${n})`, stack: 'TypeError: x\n    at ExamCard (exam.tsx:10:4)', where: '/ui/exam', platform: 'android 14', version: '1.0.0' }, token);

  // The same error from two phones is one line, counted; anyone can send, signed in or not.
  assert.equal((await crash(s1.token)).status, 201);
  assert.equal((await crash(tea.token, 12)).status, 201);
  assert.equal((await crash()).status, 201);
  assert.equal((await call('POST', '/errors', { stack: 'no message' })).status, 201);
  let errors = (await adm('GET', '/errors', undefined, boss)).data;
  assert.deepEqual(errors.map((e: any) => [e.source, e.count, e.people, e.where, e.version, e.status]), [['app', 3, 2, '/ui/exam', '1.0.0', 'open']]);
  assert.equal((await adm('GET', '/overview', undefined, boss)).data.waiting.errors, 1);
  // Marked fixed, it leaves the list; if it happens again it is back.
  assert.equal((await adm('PUT', `/errors/${errors[0]._id}`, { status: 'done' }, boss)).status, 400);
  assert.equal((await adm('PUT', `/errors/${errors[0]._id}`, { status: 'fixed' }, boss)).status, 200);
  assert.deepEqual([(await adm('GET', '/errors', undefined, boss)).data.length, (await adm('GET', '/errors?status=fixed', undefined, boss)).data.length], [0, 1]);
  await crash(s1.token);
  errors = (await adm('GET', '/errors', undefined, boss)).data;
  assert.deepEqual([errors.length, errors[0].count], [1, 4]);
  assert.equal((await adm('DELETE', `/errors/${errors[0]._id}`, undefined, boss)).status, 200);
  assert.equal(await ErrorReport.countDocuments(), 0);

  // The switches. What the app asks when it opens needs no sign-in.
  const status = async (v = '') => (await call('GET', `/app/status?version=${v}`)).data;
  assert.deepEqual(await status('1.0.0'), { maintenance: false, message: '', mustUpdate: false, storeUrl: '', supportEmail: '' });
  for (const wrong of [{ minVersion: 'two' }, { storeUrl: 'http://x.y' }, { supportEmail: 'nope' }]) assert.equal((await adm('PUT', '/settings', wrong, boss)).status, 400);
  assert.equal((await adm('PUT', '/settings', { minVersion: '1.2' }, tea)).status, 403);
  assert.equal((await adm('PUT', '/settings', { minVersion: '1.2', storeUrl: 'https://play.google.com/store/apps/details?id=x', supportEmail: 'Help@Mindoviaa.app' }, boss)).status, 200);
  assert.deepEqual([(await status('1.1.9')).mustUpdate, (await status('1.2.0')).mustUpdate, (await status('1.10')).mustUpdate, (await status()).mustUpdate, (await status('1.0')).supportEmail], [true, false, false, false, 'help@mindoviaa.app']);
  const page = await fetch(base.replace('/api', '/delete-account'));
  assert.ok(page.status === 200 && (await page.text()).includes('mailto:help@mindoviaa.app'));
  for (const p of ['/privacy', '/terms']) assert.equal((await fetch(base.replace('/api', p))).status, 200);
  const settings = (await adm('GET', '/settings', undefined, boss)).data;
  assert.deepEqual([settings.minVersion, settings.team.map((u: any) => u.username)], ['1.2', ['boss']]);

  // Maintenance: only admins get through. Signing in still works, so an admin can.
  assert.equal((await adm('PUT', '/settings', { maintenance: true, maintenanceMessage: 'Back at 6 pm' }, boss)).status, 200);
  const shut = await call('GET', '/users/profile', undefined, s1.token);
  assert.deepEqual([shut.status, shut.message], [503, 'Back at 6 pm']);
  assert.equal((await call('POST', '/auth/register', { role: 'student', displayName: 'New', username: 'newone', email: 'new@example.com', password: PASSWORD, birthDate: '2000-01-01', agree: true })).status, 503);
  assert.deepEqual([(await status()).maintenance, (await status()).message, (await login('boss')).status, (await adm('GET', '/overview', undefined, boss)).status], [true, 'Back at 6 pm', 200, 200]);
  assert.equal((await adm('PUT', '/settings', { maintenance: false }, boss)).status, 200);
  assert.equal((await call('GET', '/users/profile', undefined, s1.token)).status, 200);

  // One message to everyone, or to one kind of account.
  assert.equal((await adm('POST', '/announce', { title: 'Hi', message: '' }, boss)).status, 400);
  assert.equal((await adm('POST', '/announce', { title: 'New feature', message: 'x', audience: 'parents' }, boss)).status, 400);
  await User.updateOne({ username: 'tess' }, { globalRole: 'Teacher' });
  assert.equal((await adm('POST', '/announce', { title: 'Welcome to Mindoviaa', message: 'Thank you for joining.' }, boss)).data.sent, 7);
  assert.equal((await adm('POST', '/announce', { title: 'For teachers', message: 'A new marking screen.', audience: 'teachers' }, boss)).data.sent, 1);
  assert.deepEqual([await bell(tea), await bell(out), await bell(boss)], [['For teachers', 'Welcome to Mindoviaa'], ['Welcome to Mindoviaa'], []]);
  assert.equal((await call('GET', '/chat/unread', undefined, tea.token)).data.notifications, 2);

  const said = ((await adm('GET', '/activity', undefined, boss)).data as any[]).map((a) => a.text).reverse();
  assert.deepEqual(said, [
    'Set the oldest allowed app version to 1.2', 'Closed the app for maintenance', 'Opened the app again',
    'Announced to 7 people: Welcome to Mindoviaa', 'Announced to 1 person: For teachers'
  ]);
});

test('a deleted account takes its memberships, notifications and practice history with it', async () => {
  const { id, s1, owner } = await withBoss();
  const Member = (await import('../models/InstitutionMember')).default;
  const Notification = (await import('../models/Notification')).default;
  await call('POST', '/announcements', { institutionId: id, title: 'Hello', message: 'Welcome' }, owner.token);
  assert.equal(await Notification.countDocuments({ userId: s1.id }), 1);
  await User.updateOne({ _id: s1.id }, { deletionStatus: 'Pending Deletion', recoveryEndsAt: new Date(Date.now() - 1000) });
  await (await import('../jobs/cleanup.job')).runPermanentDeletionJob();
  const gone = await User.findById(s1.id);
  assert.deepEqual([gone.deletionStatus, gone.displayName, gone.email.startsWith('deleted_'), await Member.countDocuments({ userId: s1.id }), await Notification.countDocuments({ userId: s1.id })], ['Deleted', 'Deleted User', true, 0, 0]);
  assert.equal((await login('sid')).status, 401);
});
