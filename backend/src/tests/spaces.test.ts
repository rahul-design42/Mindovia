import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';

process.env.JWT_SECRET = 'test-secret';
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
  const r = await call('POST', '/auth/register', { role, displayName: name, username: name, email, password: PASSWORD });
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
const setUp = async () => {
  const Institution = (await import('../models/Institution')).default;
  const Member = (await import('../models/InstitutionMember')).default;
  const [owner, tea, tea2, s1, s2, s3, out] = await Promise.all(['olga', 'tess', 'theo', 'sid', 'sal', 'sky', 'otto'].map((n) => signUp(n)));
  const place = await Institution.create({ name: 'Oak School', institutionType: 'School', slug: 'oak', ownerId: owner.id, status: 'Active', studentJoinCode: 'OAKST1', teacherJoinCode: 'OAKTE1' });
  const id = String(place._id);
  await Member.create([[owner, 'Owner'], [tea, 'Teacher'], [tea2, 'Teacher'], [s1, 'Student'], [s2, 'Student'], [s3, 'Student']]
    .map(([u, role]: any) => ({ institutionId: id, userId: u.id, role, status: 'Active' })));
  return { id, owner, tea, tea2, s1, s2, s3, out };
};

test('classes: staff make and run them, students see only their own', async () => {
  const { id, owner, tea, tea2, s1, s2, s3, out } = await setUp();
  const st = async (m: string, p: string, body: unknown, who: { token: string }) => (await call(m, p, body, who.token)).status;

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

  // Students: only their classes, and only those can be opened.
  list = (await call('GET', `/classes?institutionId=${id}`, undefined, s1.token)).data;
  assert.deepEqual(list.map((c: any) => [c.name, c.students]), [['Polity B', 2]]);
  assert.equal((await call('GET', `/classes?institutionId=${id}`, undefined, s3.token)).data.length, 0);
  const seen = await call('GET', `/classes/${a}`, undefined, s1.token);
  assert.deepEqual([seen.data.students.map((s: any) => s.displayName), seen.data.manages], [['sal', 'sid'], false]);
  assert.ok(!seen.raw.includes('@'), 'no emails in a class');
  assert.equal(await st('GET', `/classes/${a}`, undefined, s3), 403);
  assert.equal(await st('GET', `/classes/${b}`, undefined, s1), 403);
  assert.equal(await st('GET', `/classes/${a}`, undefined, out), 403);
  assert.equal((await call('GET', `/classes/${a}`, undefined, tea2.token)).data.manages, false);
  assert.equal((await call('GET', `/classes/${a}`, undefined, owner.token)).data.manages, true);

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
  const st = async (m: string, p: string, body: unknown, who: { token: string }) => (await call(m, p, body, who.token)).status;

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
