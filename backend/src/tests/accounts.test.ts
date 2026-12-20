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
let User: any, EmailCode: any, Institution: any;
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
const signUp = async (name: string, role = 'student', place = `${name} school`) => {
  const email = `${name}@example.com`;
  const r = await call('POST', '/auth/register', { role, displayName: name, username: name, email, password: PASSWORD, birthDate: '2000-01-01', agree: true, ...(role === 'institution' ? { institution: { name: place, institutionType: 'School' } } : {}) });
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
  Institution = (await import('../models/Institution')).default;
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

test('sign-up needs a real code, and nobody can pick admin', async () => {
  const form = { displayName: 'A', username: 'amy', email: 'Amy@Example.com', password: PASSWORD, birthDate: '2000-01-01', agree: true };
  assert.equal((await call('POST', '/auth/register', { ...form, role: 'Platform Admin' })).status, 400);
  assert.equal((await call('POST', '/auth/register', { ...form, role: 'student', password: 'shrt1' })).status, 400);
  const r = await call('POST', '/auth/register', { ...form, role: 'student', globalRole: 'Platform Admin', emailVerified: true });
  assert.equal(r.status, 201, r.raw);
  assert.equal(r.data.token, undefined);
  assert.ok(!r.raw.includes(codeFor('amy@example.com')), 'the code must not be in the reply');
  assert.equal((await call('GET', '/users/profile', undefined, r.data.verifyToken)).status, 401);
  const code = codeFor('amy@example.com');
  const wrong = code === '000000' ? '111111' : '000000';
  assert.equal((await call('POST', '/auth/verify-email', { verifyToken: r.data.verifyToken, code: wrong })).status, 400);
  const v = await call('POST', '/auth/verify-email', { verifyToken: r.data.verifyToken, code });
  assert.equal(v.status, 200, v.raw);
  assert.equal(v.data.user.globalRole, 'Student');
  assert.equal(v.data.user.password, undefined);
  assert.equal((await call('POST', '/auth/register', { ...form, role: 'student', username: 'amy2' })).status, 409);
});

test('five wrong codes use a code up', async () => {
  const r = await call('POST', '/auth/register', { role: 'student', displayName: 'B', username: 'bob', email: 'bob@example.com', password: PASSWORD, birthDate: '2000-01-01', agree: true });
  const code = codeFor('bob@example.com');
  const wrong = code === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) await call('POST', '/auth/verify-email', { verifyToken: r.data.verifyToken, code: wrong });
  assert.equal((await call('POST', '/auth/verify-email', { verifyToken: r.data.verifyToken, code })).status, 400);
  assert.equal((await call('POST', '/auth/resend-code', { verifyToken: r.data.verifyToken })).status, 429);
  await letResend();
  assert.equal((await call('POST', '/auth/resend-code', { verifyToken: r.data.verifyToken })).status, 200);
  assert.equal((await call('POST', '/auth/verify-email', { verifyToken: r.data.verifyToken, code: codeFor('bob@example.com') })).status, 200);
});

test('a second sign-up for an unverified email cannot take over the first', async () => {
  const form = { role: 'student', displayName: 'V', username: 'victim', email: 'victim@example.com', birthDate: '2000-01-01', agree: true };
  const mine = await call('POST', '/auth/register', { ...form, password: 'my-password-1' });
  await letResend();
  await call('POST', '/auth/register', { ...form, username: 'attacker', password: 'attacker-pass-1' });
  const r = await call('POST', '/auth/verify-email', { verifyToken: mine.data.verifyToken, code: codeFor('victim@example.com') });
  assert.equal(r.status, 400);
  assert.equal((await User.findOne({ email: 'victim@example.com' })).emailVerified, false);
});

test('an unfinished sign-up does not hold its username, and is set to be deleted', async () => {
  const first = await call('POST', '/auth/register', { role: 'student', displayName: 'E', username: 'eve', email: 'eve1@example.com', password: PASSWORD, birthDate: '2000-01-01', agree: true });
  assert.ok((await User.findOne({ username: 'eve' })).verifyBy > new Date());
  assert.equal((await call('GET', '/users/check-username?username=eve')).data.available, true);
  // Someone else takes the name: the unfinished sign-up is gone and its code no longer works.
  const second = await call('POST', '/auth/register', { role: 'student', displayName: 'E', username: 'eve', email: 'eve2@example.com', password: PASSWORD, birthDate: '2000-01-01', agree: true });
  assert.equal(second.status, 201, second.raw);
  assert.equal(await User.countDocuments({ email: 'eve1@example.com' }), 0);
  assert.equal((await call('POST', '/auth/verify-email', { verifyToken: first.data.verifyToken, code: codeFor('eve1@example.com') })).status, 400);
  const v = await call('POST', '/auth/verify-email', { verifyToken: second.data.verifyToken, code: codeFor('eve2@example.com') });
  assert.equal(v.status, 200, v.raw);
  // Verified now: the name is held and the account is kept.
  assert.equal((await User.findOne({ username: 'eve' })).verifyBy, undefined);
  assert.equal((await call('GET', '/users/check-username?username=eve')).data.available, false);
  assert.equal((await call('POST', '/auth/register', { role: 'student', displayName: 'E', username: 'eve', email: 'eve3@example.com', password: PASSWORD, birthDate: '2000-01-01', agree: true })).status, 409);
});

test('sign-in, devices, and signing out the others', async () => {
  const u = await signUp('carol');
  assert.equal((await call('POST', '/auth/login', { identifier: 'carol', password: 'wrong' })).status, 401);
  const b = await call('POST', '/auth/login', { identifier: 'CAROL@example.com', password: PASSWORD, device: 'Phone' });
  assert.equal(b.status, 200, b.raw);
  assert.equal((await call('GET', '/auth/sessions', undefined, u.token)).data.length, 2);
  assert.equal((await call('POST', '/auth/logout-others', {}, u.token)).data.signedOut, 1);
  assert.equal((await call('GET', '/users/profile', undefined, b.data.token)).status, 401);
  assert.equal((await call('POST', '/auth/logout', {}, u.token)).status, 200);
  assert.equal((await call('GET', '/users/profile', undefined, u.token)).status, 401);
});

test('signing in before verifying leads back to the code step', async () => {
  await call('POST', '/auth/register', { role: 'teacher', displayName: 'D', username: 'dan', email: 'dan@example.com', password: PASSWORD, birthDate: '2000-01-01', agree: true });
  const r = await call('POST', '/auth/login', { identifier: 'dan', password: PASSWORD });
  assert.equal(r.data.needsVerification, true);
  assert.equal(r.data.token, undefined);
  const v = await call('POST', '/auth/verify-email', { verifyToken: r.data.verifyToken, code: codeFor('dan@example.com') });
  assert.equal(v.data.user.globalRole, 'Teacher');
});

test('password reset works once and signs out every device', async () => {
  const u = await signUp('erin');
  const known = await call('POST', '/auth/forgot-password', { email: u.email });
  const unknown = await call('POST', '/auth/forgot-password', { email: 'nobody@example.com' });
  assert.deepEqual([known.status, known.message], [unknown.status, unknown.message]);
  await new Promise((r) => setTimeout(r, 300));
  const c = await call('POST', '/auth/check-reset-code', { email: u.email, code: codeFor(u.email) });
  assert.equal(c.status, 200, c.raw);
  assert.equal((await call('POST', '/auth/reset-password', { resetToken: c.data.resetToken, password: 'brand-new-pass-2' })).status, 200);
  assert.equal((await call('POST', '/auth/reset-password', { resetToken: c.data.resetToken, password: 'brand-new-pass-3' })).status, 400);
  assert.equal((await call('GET', '/users/profile', undefined, u.token)).status, 401);
  assert.equal((await call('POST', '/auth/login', { identifier: 'erin', password: PASSWORD })).status, 401);
  assert.equal((await call('POST', '/auth/login', { identifier: 'erin', password: 'brand-new-pass-2' })).status, 200);
});

test('changing password; username and email are permanent', async () => {
  const u = await signUp('fay');
  assert.equal((await call('PUT', '/users/password', { oldPassword: 'nope', newPassword: 'another-pass-9' }, u.token)).status, 400);
  assert.equal((await call('PUT', '/users/password', { oldPassword: PASSWORD, newPassword: 'another-pass-9' }, u.token)).status, 200);
  assert.equal((await call('POST', '/auth/change-email', { email: 'fay2@example.com', password: 'another-pass-9' }, u.token)).status, 404);
  const r = await call('PUT', '/users/profile', { username: 'fay_new', email: 'fay2@example.com', displayName: 'Fay F' }, u.token);
  assert.equal(r.status, 200, r.raw);
  const saved = await User.findById(u.id);
  assert.deepEqual([saved.displayName, saved.username, saved.email], ['Fay F', 'fay', u.email]);
  assert.equal((await call('GET', '/users/check-username?username=fay_new')).data.available, true);
});

test('the profile route cannot change role, email or password', async () => {
  const u = await signUp('gus');
  const r = await call('PUT', '/users/profile', {
    displayName: 'Gus G', globalRole: 'Platform Admin', email: 'x@x.com', password: 'x', emailVerified: false, streak: 99, preferences: { city: 'Pune', originalDisplayName: 'x' }
  }, u.token);
  assert.equal(r.status, 200, r.raw);
  const saved = await User.findById(u.id);
  assert.deepEqual([saved.displayName, saved.globalRole, saved.email, saved.streak, saved.preferences.city, saved.preferences.originalDisplayName],
    ['Gus G', 'Student', u.email, 0, 'Pune', undefined]);
  assert.equal((await call('POST', '/auth/login', { identifier: { $ne: null }, password: 'x' })).status, 400);
});

test('deletion waits 7 days, can be undone, and is final afterwards', async () => {
  const u = await signUp('hana');
  assert.equal((await call('POST', '/account/delete', { password: 'bad' }, u.token)).status, 400);
  assert.equal((await call('POST', '/account/delete', { password: PASSWORD }, u.token)).status, 200);
  assert.equal((await call('GET', '/auth/sessions', undefined, u.token)).status, 403);
  assert.equal((await call('GET', '/account/deletion-info', undefined, u.token)).data.deletionStatus, 'Pending Deletion');
  const back = await call('POST', '/account/cancel-delete', {}, u.token);
  assert.equal(back.status, 200, back.raw);
  const restored = await User.findById(u.id);
  assert.equal(restored.displayName, 'hana');
  assert.equal(restored.preferences?.originalDisplayName, undefined);

  await call('POST', '/account/delete', { password: PASSWORD }, u.token);
  await User.updateOne({ _id: u.id }, { recoveryEndsAt: new Date(0) });
  await (await import('../jobs/cleanup.job')).runPermanentDeletionJob();
  assert.equal((await User.findById(u.id)).deletionStatus, 'Deleted');
  assert.equal((await call('GET', '/users/profile', undefined, u.token)).status, 401);
});

test('institutions: hidden until approved, joined by code, roles enforced', async () => {
  const owner = await signUp('ivy', 'institution', 'Test Academy');
  const admin = await signUp('jack');
  const student = await signUp('kim');
  const outsider = await signUp('leo');
  await User.updateOne({ _id: admin.id }, { globalRole: 'Platform Admin' });

  // The institution was asked for at sign-up and exists, waiting for approval, as soon as the email is verified.
  const made = { data: (await Institution.findOne({ ownerId: owner.id }))!.toObject() as any };
  const id = String(made.data._id);
  assert.deepEqual([made.data.name, made.data.status, String(made.data.ownerId)], ['Test Academy', 'Pending Approval', owner.id]);
  assert.equal((await call('POST', '/institutions', { name: 'Second', institutionType: 'School', status: 'Active', ownerId: student.id }, owner.token)).status, 400, 'one institution per account');
  const noPlace = await call('POST', '/auth/register', { role: 'institution', displayName: 'x', username: 'noplace', email: 'noplace@example.com', password: PASSWORD, birthDate: '2000-01-01', agree: true });
  assert.equal(noPlace.status, 400, 'an institution account needs its institution');
  const code = made.data.studentJoinCode;
  assert.match(code, /^(?=(.*[0-9]){2})(?=.*[A-Z])[A-Z0-9]{8}$/, 'eight letters and numbers');
  assert.equal((await call('GET', `/institutions/${id}`, undefined, outsider.token)).status, 404);
  assert.equal((await call('GET', `/institutions/join-info?code=${code}`, undefined, student.token)).status, 404);
  await call('PATCH', `/institutions/${id}`, { status: 'Active' }, owner.token);
  assert.equal((await call('GET', `/institutions/${id}`, undefined, owner.token)).data.status, 'Pending Approval');

  assert.equal((await call('GET', '/institutions/admin/review', undefined, owner.token)).status, 403);
  assert.equal((await call('POST', `/institutions/admin/${id}/decision`, { approve: true }, owner.token)).status, 403);
  assert.equal((await call('GET', '/institutions/admin/review', undefined, admin.token)).data.length, 1);
  assert.equal((await call('POST', `/institutions/admin/${id}/decision`, { approve: true }, admin.token)).status, 200);

  assert.equal((await call('GET', `/institutions/join-info?code=${code.toLowerCase()}`, undefined, student.token)).data.role, 'Student');
  assert.equal((await call('POST', '/institutions/join', { joinCode: code }, student.token)).data.state, 'requested');
  assert.equal((await call('GET', '/institutions/memberships', undefined, student.token)).data[0].state, 'requested');
  assert.equal((await call('GET', `/institutions/${id}/members`, undefined, student.token)).status, 403);
  assert.equal((await call('GET', `/institutions/${id}/requests`, undefined, student.token)).status, 403);
  const dash = await call('GET', `/institutions/${id}/dashboard`, undefined, owner.token);
  assert.deepEqual([dash.data.stats.totalMembers, dash.data.stats.pendingRequests], [1, 1]);
  const [request] = (await call('GET', `/institutions/${id}/requests`, undefined, owner.token)).data;
  assert.equal((await call('POST', `/institutions/${id}/requests/${request._id}/approve`, {}, owner.token)).status, 200);

  const seen = await call('GET', `/institutions/${id}`, undefined, student.token);
  assert.equal(seen.data.myRole, 'Student');
  assert.ok(!seen.raw.includes('JoinCode'), 'students must not see join codes');
  assert.ok(!(await call('GET', `/institutions/${id}/members`, undefined, student.token)).raw.includes('@'), 'students must not see emails');
  assert.equal((await call('PATCH', `/institutions/${id}/members/${student.id}/role`, { role: 'Owner' }, student.token)).status, 403);
  assert.equal((await call('POST', '/institutions', { name: 'Mine', institutionType: 'School' }, student.token)).status, 403);
  // An institution account does not join other institutions.
  const rival = await signUp('rival', 'institution');
  assert.equal((await call('GET', `/institutions/join-info?code=${code}`, undefined, rival.token)).status, 403);
  assert.equal((await call('POST', '/institutions/join', { joinCode: code }, rival.token)).status, 403);
  assert.equal((await call('POST', '/classes', { name: 'X', institutionId: id }, student.token)).status, 403);
  assert.equal((await call('POST', '/classes', { name: 'X', institutionId: id }, owner.token)).status, 201);
  assert.equal((await call('GET', `/classes?institutionId=${id}`, undefined, outsider.token)).status, 403);
  assert.equal((await call('DELETE', `/institutions/${id}/members/${owner.id}`, undefined, owner.token)).status, 400);
  assert.equal((await call('DELETE', `/institutions/${id}/members/${student.id}`, undefined, student.token)).status, 200);
});

test('dashboards count only real data', async () => {
  const s = await signUp('mia');
  const d = await call('GET', '/dashboard/student', undefined, s.token);
  assert.equal(d.status, 200, d.raw);
  assert.deepEqual([d.data.performance.testsCompleted, d.data.performance.averageScore, d.data.performance.accuracy], [0, null, null]);
  assert.equal((await call('GET', '/dashboard/teacher', undefined, s.token)).status, 200);
  assert.equal((await call('GET', '/admin/overview', undefined, s.token)).status, 403);
  await User.updateOne({ _id: s.id }, { globalRole: 'Platform Admin' });
  const a = await call('GET', '/admin/overview', undefined, s.token);
  assert.equal(a.status, 200, a.raw);
  assert.equal(a.data.stats.teachers, 1);
  assert.ok(a.data.stats.seenToday > 0);
});

test('a teacher who already teaches somewhere needs a yes from both institutions', async () => {
  const boss = await signUp('pam', 'institution');
  await User.updateOne({ _id: boss.id }, { globalRole: 'Platform Admin' });
  const open = async (name: string, who: string) => {
    const owner = await signUp(who, 'institution', name);
    const made = { data: (await Institution.findOne({ ownerId: owner.id }))!.toObject() as any };
    assert.equal((await call('POST', `/institutions/admin/${made.data._id}/decision`, { approve: true }, boss.token)).status, 200);
    return { owner, id: made.data._id as string, code: made.data.teacherJoinCode as string, students: made.data.studentJoinCode as string };
  };
  const A = await open('Alpha School', 'quin'), B = await open('Beta School', 'rex'), C = await open('Gamma School', 'sue');
  const t = await signUp('tom', 'teacher');
  const requests = async (x: typeof A) => (await call('GET', `/institutions/${x.id}/requests`, undefined, x.owner.token)).data as any[];
  const answer = (x: typeof A, r: any, verb: string, by = x.owner) => call('POST', `/institutions/${x.id}/requests/${r._id}/${verb}`, {}, by.token);
  const places = async () => ((await call('GET', '/institutions/memberships', undefined, t.token)).data as any[])
    .map((m) => `${m.institution.name}:${m.state}${m.waitingFor?.length ? `(${m.waitingFor.join(',')})` : ''}`).sort().join(' ');

  // First institution: nobody else to ask.
  assert.deepEqual((await call('GET', `/institutions/join-info?code=${A.code}`, undefined, t.token)).data.alsoAsks, []);
  await call('POST', '/institutions/join', { joinCode: A.code }, t.token);
  assert.equal(await places(), 'Alpha School:requested(Alpha School)');
  const first = await answer(A, (await requests(A))[0], 'approve');
  assert.equal(first.data.joined, true, first.raw);

  // Second institution: Alpha is asked too, and sees it among its own requests.
  assert.deepEqual((await call('GET', `/institutions/join-info?code=${B.code}`, undefined, t.token)).data.alsoAsks, ['Alpha School']);
  await call('POST', '/institutions/join', { joinCode: B.code }, t.token);
  assert.equal(await places(), 'Alpha School:member Beta School:requested(Beta School,Alpha School)');
  const [atA] = await requests(A), [atB] = await requests(B);
  assert.deepEqual([atA.kind, atA.elsewhere, atB.kind, atB.waitingFor], ['consent', 'Beta School', 'join', ['Alpha School']]);
  assert.ok(!JSON.stringify([atA, atB]).includes('@'), 'requests must not show emails');
  assert.equal((await call('GET', `/institutions/${A.id}/dashboard`, undefined, A.owner.token)).data.stats.pendingRequests, 1);

  // Only the two institutions involved can answer.
  assert.equal((await answer(C, atB, 'approve')).status, 404);
  assert.equal((await answer(A, atA, 'approve', t)).status, 403);
  assert.equal((await answer(A, atA, 'approve', B.owner)).status, 403);

  // Beta says yes first: not in yet. Then Alpha: in.
  const half = await answer(B, atB, 'approve');
  assert.deepEqual([half.data.joined, half.data.waitingFor], [false, ['Alpha School']], half.raw);
  assert.equal(await places(), 'Alpha School:member Beta School:requested(Alpha School)');
  assert.equal((await requests(B))[0].answered, true);
  assert.equal((await call('GET', `/institutions/${B.id}/dashboard`, undefined, B.owner.token)).data.stats.pendingRequests, 0);
  assert.equal((await call('GET', `/institutions/${B.id}`, undefined, t.token)).data.myRole, null);
  const full = await answer(A, atA, 'approve');
  assert.equal(full.data.joined, true, full.raw);
  assert.equal(await places(), 'Alpha School:member Beta School:member');
  assert.equal((await answer(A, atA, 'approve')).status, 400);

  // Third institution: both are asked. One no ends it, even after the others said yes.
  await call('POST', '/institutions/join', { joinCode: C.code }, t.token);
  assert.equal(await places(), 'Alpha School:member Beta School:member Gamma School:requested(Gamma School,Alpha School,Beta School)');
  await answer(C, (await requests(C))[0], 'approve');
  await answer(A, (await requests(A))[0], 'approve');
  assert.equal((await answer(B, (await requests(B))[0], 'reject')).status, 200);
  assert.equal(await places(), 'Alpha School:member Beta School:member');
  assert.equal((await requests(C)).length + (await requests(A)).length, 0);

  // Asking again, then leaving Beta: Beta's yes is no longer needed, so the others' yes is enough.
  await call('POST', '/institutions/join', { joinCode: C.code }, t.token);
  await answer(C, (await requests(C))[0], 'approve');
  await answer(A, (await requests(A))[0], 'approve');
  assert.equal(await places(), 'Alpha School:member Beta School:member Gamma School:requested(Beta School)');
  assert.equal((await call('DELETE', `/institutions/${B.id}/members/${t.id}`, undefined, t.token)).status, 200);
  assert.equal(await places(), 'Alpha School:member Gamma School:member');

  // A teacher's own space does not have to agree, and joining as a student asks nobody else.
  const solo = await signUp('uma', 'teacher');
  const own = await call('POST', '/institutions', { name: 'Uma Classes', institutionType: 'Solo teacher' }, solo.token);
  await call('POST', `/institutions/admin/${own.data._id}/decision`, { approve: true }, boss.token);
  assert.deepEqual((await call('GET', `/institutions/join-info?code=${A.code}`, undefined, solo.token)).data.alsoAsks, []);
  assert.deepEqual((await call('GET', `/institutions/join-info?code=${B.students}`, undefined, t.token)).data.alsoAsks, []);
});
