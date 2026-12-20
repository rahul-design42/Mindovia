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

test('classes: staff make and run them, students see only their own', async () => {
  const { id, owner, tea, tea2, s1, s2, s3, out } = await setUp();

  assert.equal(await st('POST', '/classes', { institutionId: id, name: 'X' }, s1), 403, 'students cannot make classes');
  assert.equal(await st('POST', '/classes', { institutionId: id, name: 'X' }, out), 403);
  assert.equal(await st('POST', '/classes', { institutionId: id, name: ' ' }, tea), 400);
  const a = (await call('POST', '/classes', { institutionId: id, name: 'Polity A', section: 'Mon 10 am', teacherId: tea2.id }, tea.token)).data._id;
  const b = (await call('POST', '/classes', { institutionId: id, name: 'History', teacherId: tea2.id }, owner.token)).data._id;
  let list = (await call('GET', `/classes?institutionId=${id}`, undefined, owner.token)).data;
  assert.deepEqual(list.map((c: any) => [c.name, c.teacher.displayName, c.students]), [['History', 'theo', 0], ['Polity A', 'tess', 0]],
    'a teacher always gets their own class; an admin can give one to a teacher');
  assert.equal(await st('POST', '/classes', { institutionId: id, name: 'Y', teacherId: s1.id }, owner), 400, 'a student cannot be the teacher');

  // Only the class teacher or an admin changes a class.
  assert.equal(await st('PUT', `/classes/${a}/students`, { studentIds: [s1.id] }, tea2), 403);
  assert.equal(await st('PATCH', `/classes/${a}`, { name: 'Mine now' }, tea2), 403);
  assert.equal(await st('DELETE', `/classes/${a}`, undefined, s1), 403);
  assert.equal(await st('PUT', `/classes/${a}/students`, { studentIds: [s1.id, out.id] }, tea), 400, 'outsiders cannot be added');
  assert.equal(await st('PUT', `/classes/${a}/students`, { studentIds: [s1.id, tea2.id] }, tea), 400, 'teachers are not students');
  assert.equal(await st('PUT', `/classes/${a}/students`, { studentIds: [s1.id, s2.id, s1.id] }, tea), 200);
  assert.equal(await st('PATCH', `/classes/${a}`, { teacherId: tea2.id }, tea), 403, 'only an admin changes the teacher');
  assert.equal(await st('PATCH', `/classes/${a}`, { name: 'Polity B', section: '' }, tea), 200);

  // Students see the institution's classes and which they are in, but open only their own.
  list = (await call('GET', `/classes?institutionId=${id}`, undefined, s1.token)).data;
  assert.deepEqual(list.map((c: any) => [c.name, c.students, c.joined, c.joining]), [['History', 0, false, 'closed'], ['Polity B', 2, true, 'closed']]);
  // Unless the institution keeps its classes to those who are in them.
  assert.equal(await st('PATCH', `/institutions/${id}/settings`, { showClasses: false }, owner), 200);
  list = (await call('GET', `/classes?institutionId=${id}`, undefined, s1.token)).data;
  assert.deepEqual(list.map((c: any) => c.name), ['Polity B']);
  assert.equal((await call('GET', `/classes?institutionId=${id}`, undefined, s3.token)).data.length, 0);
  assert.equal(await st('PATCH', `/institutions/${id}/settings`, { showClasses: true }, owner), 200);
  const seen = await call('GET', `/classes/${a}`, undefined, s1.token);
  assert.deepEqual([seen.data.students.map((s: any) => s.displayName), seen.data.manages], [['sal', 'sid'], false]);
  assert.ok(!seen.raw.includes('@'), 'no emails in a class');
  assert.equal(await st('GET', `/classes/${a}`, undefined, s3), 403);
  assert.equal(await st('GET', `/classes/${b}`, undefined, s1), 403);
  assert.equal(await st('GET', `/classes/${a}`, undefined, out), 403);
  assert.equal((await call('GET', `/classes/${a}`, undefined, tea2.token)).data.manages, false);
  assert.equal((await call('GET', `/classes/${a}`, undefined, owner.token)).data.manages, true);

  // Subjects: added by the class teacher or an admin, each with a teacher of the institution.
  const sub = (body: object, who: any, sid = '') => call(sid ? 'PATCH' : 'POST', `/classes/${a}/subjects${sid ? `/${sid}` : ''}`, body, who.token);
  assert.equal((await sub({ name: 'Maths' }, tea2)).status, 403);
  assert.equal((await sub({ name: 'Maths' }, s1)).status, 403);
  assert.equal((await sub({ name: '  ' }, tea)).status, 400);
  assert.equal((await sub({ name: 'Maths', teacherId: s1.id }, tea)).status, 400, 'a student cannot teach a subject');
  assert.equal((await sub({ name: 'Maths', teacherId: out.id }, tea)).status, 400);
  const maths = (await sub({ name: ' Maths ' }, tea)).data._id;
  const science = (await sub({ name: 'Science', teacherId: tea2.id }, owner)).data._id;
  assert.equal((await sub({ name: 'maths' }, tea)).status, 400, 'no subject twice');
  assert.equal((await sub({ name: 'Science' }, tea, maths)).status, 400);
  assert.equal((await sub({ name: 'Mathematics' }, tea, maths)).status, 200);
  assert.equal((await sub({ name: 'x' }, tea, a)).status, 404);
  let cls = (await call('GET', `/classes/${a}`, undefined, s1.token)).data;
  assert.deepEqual(cls.subjects.map((s: any) => [s.name, s.teacher.displayName]), [['Mathematics', 'tess'], ['Science', 'theo']]);
  list = (await call('GET', `/classes?institutionId=${id}`, undefined, tea2.token)).data;
  assert.deepEqual(list.map((k: any) => [k.name, k.subjects, k.teaches]), [['History', 0, []], ['Polity B', 2, ['Science']]]);
  // A subject teacher does not run the class.
  assert.equal(await st('PATCH', `/classes/${a}`, { name: 'Mine' }, tea2), 403);
  assert.equal(await st('DELETE', `/classes/${a}/subjects/${science}`, undefined, tea2), 403);
  assert.equal(await st('DELETE', `/classes/${a}/subjects/${maths}`, undefined, tea), 200);
  // A teacher who leaves hands their subject back to the class teacher.
  assert.equal(await st('DELETE', `/institutions/${id}/members/${tea2.id}`, undefined, owner), 200);
  cls = (await call('GET', `/classes/${a}`, undefined, tea.token)).data;
  assert.deepEqual(cls.subjects.map((s: any) => [s.name, s.teacher.displayName]), [['Science', 'tess']]);
  const Member = (await import('../models/InstitutionMember')).default;
  await Member.create({ institutionId: id, userId: tea2.id, role: 'Teacher', status: 'Active' });

  // Leaving the institution takes a student out of its classes.
  assert.equal(await st('DELETE', `/institutions/${id}/members/${s2.id}`, undefined, owner), 200);
  assert.equal((await call('GET', `/classes/${a}`, undefined, tea.token)).data.students.length, 1);
  assert.equal(await st('PATCH', `/classes/${a}`, { teacherId: tea2.id }, owner), 200);
  assert.equal(await st('DELETE', `/classes/${a}`, undefined, tea), 403, 'no longer their class');
  assert.equal(await st('DELETE', `/classes/${a}`, undefined, tea2), 200);
  assert.equal(await st('GET', `/classes/${a}`, undefined, owner), 404);
});

test('notices and calendar: staff post, everyone reads, outsiders see nothing', async () => {
  const Institution = (await import('../models/Institution')).default;
  const Member = (await import('../models/InstitutionMember')).default;
  const [owner, tea, tea2, s1, out] = await Promise.all(['una', 'tim', 'tara', 'sue', 'ozzy'].map((n) => signUp(n)));
  const place = await Institution.create({ name: 'Elm School', institutionType: 'School', slug: 'elm', ownerId: owner.id, status: 'Active', studentJoinCode: 'ELMST1', teacherJoinCode: 'ELMTE1' });
  const id = String(place._id);
  await Member.create([[owner, 'Owner'], [tea, 'Teacher'], [tea2, 'Teacher'], [s1, 'Student']].map(([u, role]: any) => ({ institutionId: id, userId: u.id, role, status: 'Active' })));

  assert.equal(await st('POST', '/announcements', { institutionId: id, title: 'Hi', message: 'x' }, s1), 403);
  assert.equal(await st('POST', '/announcements', { institutionId: id, title: 'Hi', message: 'x' }, out), 403);
  assert.equal(await st('POST', '/announcements', { institutionId: id, title: '', message: 'x' }, tea), 400);
  assert.equal(await st('POST', '/announcements', { institutionId: id, title: 'Hi', message: 'y'.repeat(2001) }, tea), 400);
  const n = (await call('POST', '/announcements', { institutionId: id, title: 'Mock moved', message: 'Now on Saturday.' }, tea.token)).data;
  const forStudent = await call('GET', `/announcements?institutionId=${id}`, undefined, s1.token);
  assert.deepEqual(forStudent.data.map((x: any) => [x.title, x.author.displayName, x.mine]), [['Mock moved', 'tim', false]]);
  assert.ok(!forStudent.raw.includes('@'));
  assert.equal(await st('GET', `/announcements?institutionId=${id}`, undefined, out), 403);
  assert.equal(await st('GET', '/announcements', undefined, s1), 400, 'an institution has to be named');
  assert.equal(await st('DELETE', `/announcements/${n._id}`, undefined, s1), 403);
  assert.equal(await st('DELETE', `/announcements/${n._id}`, undefined, tea2), 403, 'another teacher cannot delete it');
  assert.equal(await st('DELETE', `/announcements/${n._id}`, undefined, owner), 200);
  assert.equal((await call('GET', `/announcements?institutionId=${id}`, undefined, s1.token)).data.length, 0);

  const soon = new Date(Date.now() + 86400_000).toISOString(), old = new Date(Date.now() - 60 * 86400_000).toISOString();
  const ev = (more: object) => ({ title: 'Parents meeting', eventType: 'Notice', date: soon, ...more });
  assert.equal(await st('POST', `/institutions/${id}/calendar`, ev({}), s1), 403);
  assert.equal(await st('POST', `/institutions/${id}/calendar`, ev({}), out), 403);
  assert.equal(await st('POST', `/institutions/${id}/calendar`, ev({ eventType: 'Party' }), tea), 400);
  assert.equal(await st('POST', `/institutions/${id}/calendar`, ev({ date: 'never' }), tea), 400);
  assert.equal(await st('POST', `/institutions/${id}/calendar`, ev({ title: '' }), tea), 400);
  const e = (await call('POST', `/institutions/${id}/calendar`, ev({ visibility: 'Teachers-only', institutionId: 'x' }), tea.token)).data;
  await call('POST', `/institutions/${id}/calendar`, ev({ title: 'Long ago', date: old }), owner.token);
  const cal = (await call('GET', `/institutions/${id}/calendar`, undefined, s1.token)).data;
  assert.deepEqual(cal.map((x: any) => [x.title, x.eventType, x.mine]), [['Parents meeting', 'Notice', false]], 'students see it; old events drop off');
  assert.equal(await st('GET', `/institutions/${id}/calendar`, undefined, out), 403);
  assert.equal(await st('DELETE', `/institutions/${id}/calendar/${e._id}`, undefined, s1), 403);
  assert.equal(await st('DELETE', `/institutions/${id}/calendar/${e._id}`, undefined, tea2), 403);
  assert.equal(await st('DELETE', `/institutions/${id}/calendar/${e._id}`, undefined, tea), 200);
  assert.equal(await st('DELETE', `/institutions/${id}/calendar/${e._id}`, undefined, tea), 404);

  // What a student sees of the institution: its contact details, never the join codes.
  await call('PATCH', `/institutions/${id}`, { email: 'office@elm.test', phone: '12345', description: 'A school.' }, owner.token);
  const page = await call('GET', `/learning/space/${id}`, undefined, s1.token);
  assert.ok(page.raw.includes('office@elm.test') && !page.raw.includes('ELMST1') && !page.raw.includes('ELMTE1'));
});

test('finding an institution, its page, and joining with or without a code', async () => {
  const { id, owner, tea, s1, out } = await setUp();
  const Institution = (await import('../models/Institution')).default;
  const newbie = await signUp('nia'), newTeacher = await signUp('ned', 'teacher');
  await Institution.updateOne({ _id: id }, { description: 'A good school.', city: 'Pune', director: 'Dr. Rao' });

  // A public institution can be found by people who are not in it, by name or city.
  const find = async (q: string, who: any) => ((await call('GET', `/institutions/discover?q=${q}`, undefined, who.token)).data as any[]).map((i) => i.name);
  assert.deepEqual(await find('oak', newbie), ['Oak School']);
  assert.deepEqual(await find('pun', newbie), ['Oak School']);
  assert.deepEqual(await find('.*', newbie), [], 'the search is plain text');
  assert.deepEqual(await find('oak', s1), [], 'not the ones you are already in');
  assert.equal((await call('GET', '/institutions/discover')).status, 401);

  // Its page: who runs it, its people and classes, and what joining would mean. No codes, no emails.
  const cls = (await call('POST', '/classes', { institutionId: id, name: 'Batch A' }, tea.token)).data._id;
  let page = await call('GET', `/institutions/${id}/profile`, undefined, newbie.token);
  assert.equal(page.status, 200, page.raw);
  assert.deepEqual([page.data.name, page.data.director, page.data.stats, page.data.classes.map((c: any) => c.name)],
    ['Oak School', 'Dr. Rao', { students: 3, teachers: 3, classes: 1 }, ['Batch A']]);
  assert.deepEqual(page.data.people.map((p: any) => [p.displayName, p.title]), [['olga', 'Owner'], ['tess', 'Teacher'], ['theo', 'Teacher']]);
  assert.deepEqual([page.data.my.state, page.data.my.canJoin, page.data.my.role, page.data.my.instant], ['none', true, 'Student', false]);
  assert.ok(!page.raw.includes('JoinCode') && !page.raw.includes('@') && !page.raw.includes('OAKST123'), page.raw);
  assert.equal((await call('GET', `/institutions/${id}/profile`, undefined, newTeacher.token)).data.my.role, 'Teacher', 'a teacher account asks to teach');
  assert.equal((await call('GET', `/institutions/${id}/profile`, undefined, s1.token)).data.my.state, 'member');

  // Asking without a code always waits for a yes, even where the student code lets people straight in.
  await call('PATCH', `/institutions/${id}/settings`, { studentJoining: 'Auto Approve' }, owner.token);
  const asked = await call('POST', '/institutions/join', { institutionId: id }, newbie.token);
  assert.deepEqual([asked.status, asked.data.state], [201, 'requested']);
  assert.equal((await call('POST', '/institutions/join', { institutionId: id }, newbie.token)).status, 400, 'not twice');
  assert.equal((await call('GET', `/institutions/${id}/profile`, undefined, newbie.token)).data.my.state, 'requested');
  // Still in the list, marked as asked, so the request is not lost from sight.
  assert.deepEqual(((await call('GET', '/institutions/discover', undefined, newbie.token)).data as any[]).map((i) => [i.name, i.state]), [['Oak School', 'requested']]);
  assert.equal(await st('DELETE', `/institutions/join-request?institutionId=${id}`, undefined, newbie), 200);
  assert.equal((await call('GET', '/institutions/discover', undefined, newbie.token)).data[0].state, 'none');

  // Private: not found, no page, no request. Only a code opens it.
  assert.equal(await st('PATCH', `/institutions/${id}/settings`, { visibility: 'Private' }, owner), 200);
  assert.deepEqual(await find('oak', newbie), []);
  assert.equal(await st('GET', `/institutions/${id}/profile`, undefined, newbie), 404);
  assert.equal((await call('POST', '/institutions/join', { institutionId: id }, newbie.token)).status, 404);
  assert.equal(await st('GET', `/institutions/${id}/profile?code=ZZZZZZ99`, undefined, newbie), 404);
  page = await call('GET', `/institutions/${id}/profile?code=OAKST123`, undefined, newbie.token);
  assert.deepEqual([page.status, page.data.my.canJoin, page.data.my.instant], [200, true, true]);
  assert.equal(await st('GET', `/institutions/${id}/profile`, undefined, s1), 200, 'members always see it');

  // A class code: into the institution and the class in one step.
  let code = (await call('GET', `/classes/${cls}`, undefined, tea.token)).data.classCode as string;
  assert.match(code, /^(?=(.*[0-9]){2})(?=.*[A-Z])[A-Z0-9]{8}$/, 'eight letters and numbers');
  assert.equal((await call('GET', `/institutions/join-info?code=${code}`, undefined, newbie.token)).status, 404, 'the class does not take its code yet');
  assert.equal(await st('PATCH', `/classes/${cls}`, { joining: 'nonsense' }, tea), 400);
  assert.equal(await st('PATCH', `/classes/${cls}`, { joining: 'code' }, tea), 200);
  const info = await call('GET', `/institutions/join-info?code=${code}`, undefined, newbie.token);
  assert.deepEqual([info.data.institutionName, info.data.className, info.data.role, info.data.member], ['Oak School', 'Batch A', 'Student', false]);
  assert.equal((await call('GET', `/institutions/${id}/profile?code=${code}`, undefined, newbie.token)).data.my.className, 'Batch A');
  const inOne = await call('POST', '/institutions/join', { joinCode: code }, newbie.token);
  assert.deepEqual([inOne.data.state, inOne.data.classId], ['member', cls]);
  assert.deepEqual((await call('GET', `/classes/${cls}`, undefined, newbie.token)).data.students.map((x: any) => x.displayName), ['nia']);
  assert.equal((await call('GET', `/classes/${cls}`, undefined, newbie.token)).data.classCode, undefined, 'students do not see the code');
  // Someone already in the institution uses it just for the class. A teacher cannot.
  assert.equal((await call('GET', `/institutions/join-info?code=${code}`, undefined, s1.token)).data.member, true);
  assert.equal((await call('POST', '/institutions/join', { joinCode: code }, s1.token)).data.state, 'member');
  assert.equal((await call('POST', '/institutions/join', { joinCode: code }, s1.token)).status, 400, 'already in the class');
  assert.equal((await call('POST', '/institutions/join', { joinCode: code }, tea.token)).status, 400);
  assert.equal((await call('GET', `/classes/${cls}`, undefined, tea.token)).data.students.length, 2);

  // Where students are approved first, the class comes with the approval.
  await call('PATCH', `/institutions/${id}/settings`, { studentJoining: 'Require Approval' }, owner.token);
  assert.equal((await call('POST', '/institutions/join', { joinCode: code }, out.token)).data.state, 'requested');
  const [waiting] = (await call('GET', `/institutions/${id}/requests`, undefined, owner.token)).data;
  assert.deepEqual([waiting.user.displayName, waiting.className], ['otto', 'Batch A']);
  assert.equal(await st('POST', `/institutions/${id}/requests/${waiting._id}/approve`, {}, owner), 200);
  assert.equal((await call('GET', `/classes/${cls}`, undefined, tea.token)).data.students.length, 3);

  // A new code ends the old one. An open class is joined with a tap, a closed one not at all; and left again.
  assert.equal(await st('POST', `/classes/${cls}/code`, undefined, s1), 403);
  const fresh = (await call('POST', `/classes/${cls}/code`, undefined, tea.token)).data.classCode;
  assert.notEqual(fresh, code);
  assert.equal((await call('GET', `/institutions/join-info?code=${code}`, undefined, newTeacher.token)).status, 404);
  const { s2, s3 } = { s2: await signUp('uma'), s3: await signUp('vik') };
  const Member = (await import('../models/InstitutionMember')).default;
  await Member.create([s2, s3].map((u) => ({ institutionId: id, userId: u.id, role: 'Student', status: 'Active' })));
  assert.equal(await st('POST', `/classes/${cls}/join`, undefined, s2), 403, 'it needs its code');
  assert.equal(await st('PATCH', `/classes/${cls}`, { joining: 'open' }, tea), 200);
  assert.equal(await st('POST', `/classes/${cls}/join`, undefined, s2), 200);
  assert.equal(await st('POST', `/classes/${cls}/join`, undefined, tea), 400);
  assert.equal(await st('POST', `/classes/${cls}/join`, undefined, newTeacher), 403, 'not a member');
  assert.equal((await call('GET', `/classes/${cls}`, undefined, s2.token)).data.canLeave, true);
  assert.equal(await st('DELETE', `/classes/${cls}/join`, undefined, s2), 200);
  assert.equal(await st('GET', `/classes/${cls}`, undefined, s2), 403);
  assert.equal(await st('PATCH', `/classes/${cls}`, { joining: 'closed' }, tea), 200);
  assert.equal(await st('POST', `/classes/${cls}/join`, undefined, s3), 403);
  assert.equal(await st('DELETE', `/classes/${cls}/join`, undefined, s1), 403, 'a closed class is left through the teacher');
});

test('people, roles and permissions', async () => {
  const { id, owner, tea, tea2, s1, s2, out } = await setUp();
  const User = (await import('../models/User')).default;
  const Member = (await import('../models/InstitutionMember')).default;
  const perms = async (who: any) => (await call('GET', `/institutions/${id}`, undefined, who.token)).data.myPermissions as string[];

  // An institution's own account is not one of its people.
  const desk = await signUp('desk');
  await User.updateOne({ _id: desk.id }, { globalRole: 'Institution Admin' });
  await Member.create({ institutionId: id, userId: desk.id, role: 'Institution Admin', status: 'Active' });
  const people = (await call('GET', `/institutions/${id}/members`, undefined, s1.token)).data as any[];
  assert.deepEqual(people.map((m) => [m.userId.displayName, m.title]).sort(), [['olga', 'Owner'], ['sal', 'Student'], ['sid', 'Student'], ['sky', 'Student'], ['tess', 'Teacher'], ['theo', 'Teacher']]);
  assert.equal(await st('GET', `/institutions/${id}/members/${desk.id}`, undefined, owner), 404);

  // One person: a teacher's classes and subjects, a student's classes and marks. Emails only to those who manage members.
  const cls = (await call('POST', '/classes', { institutionId: id, name: 'Batch A' }, tea.token)).data._id;
  await call('POST', `/classes/${cls}/subjects`, { name: 'Maths', teacherId: tea2.id }, tea.token);
  await call('PUT', `/classes/${cls}/students`, { studentIds: [s1.id] }, tea.token);
  let one = await call('GET', `/institutions/${id}/members/${tea2.id}`, undefined, s1.token);
  assert.deepEqual([one.data.displayName, one.data.title, one.data.classes, one.data.email, one.data.can], ['theo', 'Teacher', [{ _id: cls, name: 'Batch A', subjects: ['Maths'], own: false }], undefined, { remove: false, admin: false, role: false, attendance: false, fees: false }]);
  one = await call('GET', `/institutions/${id}/members/${s1.id}`, undefined, tea.token);
  assert.deepEqual([one.data.classes.map((c: any) => c.name), one.data.exams, one.data.email], [['Batch A'], { taken: 0, average: null }, undefined]);
  one = await call('GET', `/institutions/${id}/members/${s1.id}`, undefined, owner.token);
  assert.deepEqual([one.data.email, one.data.can], ['sid@example.com', { remove: true, admin: false, role: false, attendance: true, fees: true }]);
  // The links to a student's attendance and fees show exactly to those the server lets in.
  for (const [who, attendance, fees] of [[owner, true, true], [tea, true, false], [tea2, true, false], [s2, false, false]] as [any, boolean, boolean][]) {
    const { can } = (await call('GET', `/institutions/${id}/members/${s1.id}`, undefined, who.token)).data;
    const open = [await st('GET', `/attendance/space/${id}/record?student=${s1.id}`, undefined, who), await st('GET', `/fees/space/${id}/students/${s1.id}`, undefined, who)].map((x) => x === 200);
    assert.deepEqual([can.attendance, can.fees, ...open], [attendance, fees, attendance, fees]);
  }
  one = await call('GET', `/institutions/${id}/members/${s1.id}`, undefined, s2.token);
  assert.deepEqual([one.data.classes, one.data.exams, one.data.email], [[], undefined, undefined], 'another student sees little');
  assert.equal(await st('GET', `/institutions/${id}/members/${s1.id}`, undefined, out), 403);

  // What a plain teacher may do is the institution's choice.
  assert.deepEqual((await perms(tea)).sort(), ['calendar.add', 'classes.create', 'exams.publish', 'invite', 'notices.post']);
  assert.deepEqual(await perms(s1), []);
  assert.equal((await perms(owner)).length, 15);
  assert.equal(await st('GET', `/institutions/${id}/roles`, undefined, tea), 403);
  assert.equal(await st('PUT', `/institutions/${id}/roles/teacher`, { permissions: ['nope'] }, owner), 400);
  assert.equal(await st('PUT', `/institutions/${id}/roles/teacher`, { permissions: ['notices.post'] }, owner), 200);
  assert.deepEqual(await perms(tea), ['notices.post']);
  assert.equal(await st('POST', '/classes', { institutionId: id, name: 'No' }, tea), 403, 'teachers no longer open classes');
  assert.equal(await st('POST', `/institutions/${id}/calendar`, { title: 'Day', eventType: 'Holiday', date: new Date(Date.now() + 86400_000) }, tea), 403);
  assert.equal(await st('POST', '/announcements', { institutionId: id, title: 'Hi', message: 'There' }, tea), 201);
  assert.equal((await call('GET', `/institutions/${id}`, undefined, tea.token)).data.studentJoinCode, undefined);
  assert.equal(await st('PATCH', `/classes/${cls}`, { name: 'Batch A1' }, tea), 200, 'still runs their own class');

  // A role the institution makes, given to one teacher.
  const role = (body: object, who = owner, rid = '') => call(rid ? 'PUT' : 'POST', `/institutions/${id}/roles${rid ? `/${rid}` : ''}`, body, who.token);
  assert.equal((await role({ name: 'A', permissions: [] })).status, 400);
  assert.equal((await role({ name: 'Teacher', permissions: [] })).status, 400, 'not a built-in name');
  const coord = (await role({ name: 'Coordinator', permissions: ['requests', 'classes.all', 'classes.create', 'roles', 'invite'] })).data._id;
  assert.equal((await role({ name: 'coordinator', permissions: [] })).status, 400);
  const give = (who: any, to: any, body: object) => st('PATCH', `/institutions/${id}/members/${to.id}/role`, body, who);
  assert.equal(await give(tea, tea2, { roleId: coord }), 403);
  assert.equal(await give(owner, s1, { roleId: coord }), 400, 'roles are for teachers');
  assert.equal(await give(owner, tea2, { roleId: 'aaaaaaaaaaaaaaaaaaaaaaaa' }), 404);
  assert.equal(await give(owner, tea2, { roleId: coord }), 200);
  assert.deepEqual((await perms(tea2)).sort(), ['classes.all', 'classes.create', 'invite', 'requests', 'roles']);
  assert.equal((await call('GET', `/institutions/${id}/members/${tea2.id}`, undefined, s1.token)).data.title, 'Coordinator');
  // The coordinator answers requests, runs every class and sees the student code, and nothing more.
  assert.equal(await st('GET', `/institutions/${id}/requests`, undefined, tea2), 200);
  assert.equal(await st('PATCH', `/classes/${cls}`, { name: 'Batch A2' }, tea2), 200);
  assert.equal((await call('GET', `/institutions/${id}`, undefined, tea2.token)).data.studentJoinCode, 'OAKST123');
  assert.equal((await call('GET', `/institutions/${id}`, undefined, tea2.token)).data.teacherJoinCode, undefined);
  assert.equal(await st('PATCH', `/institutions/${id}/settings`, { visibility: 'Private' }, tea2), 403);
  assert.equal(await st('DELETE', `/institutions/${id}/members/${s2.id}`, undefined, tea2), 403);
  assert.equal(await st('POST', '/announcements', { institutionId: id, title: 'Hi', message: 'There' }, tea2), 403);
  // They manage roles, but cannot hand out more than they hold, nor make an admin.
  assert.equal((await role({ name: 'Boss', permissions: ['settings'] }, tea2)).status, 403);
  assert.equal((await role({ name: 'Helper', permissions: ['requests'] }, tea2)).status, 201);
  assert.equal(await give(tea2, tea, { role: 'Teacher' }), 403);
  assert.equal(await give(tea2, tea, { roleId: coord }), 200);
  const roles = (await call('GET', `/institutions/${id}/roles`, undefined, owner.token)).data;
  assert.deepEqual([roles.permissions.length, roles.teacher, roles.roles.map((r: any) => [r.name, r.members])],
    [15, { permissions: ['notices.post'], members: 0 }, [['Coordinator', 2], ['Helper', 0]]]);

  // Changing a role changes what its holders may do; removing it makes them plain teachers.
  assert.equal((await role({ name: 'Coordinator', permissions: ['requests'] }, owner, coord)).status, 200);
  assert.deepEqual(await perms(tea2), ['requests']);
  assert.equal(await st('DELETE', `/institutions/${id}/roles/${coord}`, undefined, tea), 403);
  assert.equal(await st('DELETE', `/institutions/${id}/roles/${coord}`, undefined, owner), 200);
  assert.deepEqual(await perms(tea2), ['notices.post']);
  // Nobody is made an admin any more. One from before can be made a teacher again, by the owner.
  assert.equal(await give(owner, tea2, { role: 'Institution Admin' }), 400);
  await Member.updateOne({ institutionId: id, userId: tea2.id }, { role: 'Institution Admin' });
  assert.equal((await perms(tea2)).length, 15);
  assert.equal((await call('GET', `/institutions/${id}/members/${tea2.id}`, undefined, owner.token)).data.can.admin, true);
  assert.equal(await give(tea, tea2, { role: 'Teacher' }), 403);
  assert.equal(await give(owner, tea2, { role: 'Teacher' }), 200);
  assert.deepEqual(await perms(tea2), ['notices.post']);

  // An institution account is its institution: one picture for both, whichever is changed.
  const Institution = (await import('../models/Institution')).default;
  await Institution.updateOne({ _id: id }, { ownerId: desk.id, logo: 'https://pics.example/old.png' });
  const { sharePicture, upgradeInstitutions } = await import('../services/institution.service');
  await sharePicture.fromAccount(desk.id, 'https://pics.example/new.png');
  assert.equal((await Institution.findById(id))!.logo, 'https://pics.example/new.png');
  await sharePicture.fromInstitution(desk.id, 'https://pics.example/newer.png');
  assert.equal((await User.findById(desk.id))!.avatar, 'https://pics.example/newer.png');
  await sharePicture.fromInstitution(tea.id, 'https://pics.example/no.png');
  assert.equal((await User.findById(tea.id))!.avatar, undefined, 'a teacher who owns a space keeps their own picture');
  // Older data is brought in line when the server starts: short codes are made again, a missing logo is taken from the account.
  await Institution.updateOne({ _id: id }, { studentJoinCode: 'ABC123', logo: '' });
  await upgradeInstitutions();
  const after = (await Institution.findById(id))!;
  assert.match(after.studentJoinCode, /^[A-Z0-9]{8}$/);
  assert.deepEqual([after.teacherJoinCode, after.logo], ['OAKTE123', 'https://pics.example/newer.png']);
});
