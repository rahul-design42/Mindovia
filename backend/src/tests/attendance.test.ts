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

let Place: any, Member: any, Class: any, Sheet: any, Calendar: any;
type Who = { token: string; id: string };
const setUp = async () => {
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
  mails.length = 0;
  Place = (await import('../models/Institution')).default;
  Member = (await import('../models/InstitutionMember')).default;
  Class = (await import('../models/Class')).default;
  Sheet = (await import('../models/Attendance')).default;
  Calendar = (await import('../models/AcademicCalendar')).default;
  const [olga, tara, sam, ana, bob, cid, out] = (await Promise.all([signUp('olga', 'teacher'), signUp('tara', 'teacher'), signUp('sam', 'teacher'), signUp('ana'), signUp('bob'), signUp('cid'), signUp('outer', 'teacher')])) as [Who, Who, Who, Who, Who, Who, Who];
  const place = await Place.create({ name: 'Oak', institutionType: 'School', slug: 'oak', ownerId: olga.id, status: 'Active', studentJoinCode: 'OAKST123', teacherJoinCode: 'OAKTE123' });
  await Member.create([[olga, 'Owner'], [tara, 'Teacher'], [sam, 'Teacher'], [ana, 'Student'], [bob, 'Student'], [cid, 'Student']].map(([w, role]: any) => ({ institutionId: place._id, userId: w.id, role, status: 'Active' })));
  const cls = await Class.create({ institutionId: place._id, name: '10 A', teacherId: tara.id, students: [ana.id, bob.id], subjects: [{ name: 'Maths', teacherId: sam.id }, { name: 'Hindi', teacherId: tara.id }], inviteLink: 'x', classCode: 'SAAAA111' });
  return { olga, tara, sam, ana, bob, cid, out, place: String(place._id), k: String(cls._id), maths: String(cls.subjects[0]._id), hindi: String(cls.subjects[1]._id) };
};
const get = (p: string, w: Who) => call('GET', `/attendance${p}`, undefined, w.token);
const put = (p: string, w: Who, body: unknown) => call('PUT', `/attendance${p}`, body, w.token);
const ago = (n: number) => new Date(Date.now() + 5.5 * 3600_000 - n * 86400_000).toISOString().slice(0, 10);

test('the class teacher marks the day, everyone starting as present', async () => {
  const { olga, tara, sam, ana, bob, cid, out, place, k } = await setUp();
  const empty = (await get(`/class/${k}`, tara)).data;
  assert.deepEqual([empty.rev, empty.canSave, empty.students.map((s: any) => s.mark)], [0, true, [null, null]]);
  for (const w of [sam]) assert.equal((await put(`/class/${k}`, w, { rev: 0, marks: {} })).status, 403, 'a subject teacher does not mark the day');
  for (const w of [ana, out]) assert.ok([403].includes((await get(`/class/${k}`, w)).status));
  assert.equal((await put(`/class/${k}`, tara, { rev: 0, marks: { [cid.id]: 'A' } })).status, 409, 'not in the class');
  assert.equal((await put(`/class/${k}`, tara, { rev: 0, marks: { [bob.id]: 'X' } })).status, 400);
  assert.deepEqual((await get(`/space/${place}`, tara)).data.classes[0].slots.map((s: any) => [s.mine, s.taken]), [[true, false]]);
  // Two taps at the same moment make one sheet.
  const twice = await Promise.all([1, 2].map(() => put(`/class/${k}`, tara, { rev: 0, marks: { [bob.id]: 'A' } })));
  assert.deepEqual(twice.map((r) => r.status).sort(), [200, 409]);
  assert.equal(await Sheet.countDocuments(), 1);
  const told = (await call('GET', '/notifications', undefined, bob.token)).data.items;
  assert.deepEqual(told.map((n: any) => [n.title, n.link.screen]), [['Marked absent', 'attendanceRecord']]);
  assert.equal((await call('GET', '/notifications', undefined, ana.token)).data.items.length, 0);
  // Corrected the same day, and kept on record; an old copy of the sheet cannot overwrite it.
  assert.equal((await put(`/class/${k}`, tara, { rev: 1, marks: { [bob.id]: 'L' } })).status, 200);
  assert.equal((await put(`/class/${k}`, tara, { rev: 1, marks: {} })).status, 409);
  const after = (await get(`/class/${k}`, olga)).data;
  assert.deepEqual(after.changes.map((x: any) => [x.by, x.student, x.from, x.to]), [['tara', 'bob', 'A', 'L']]);
  assert.equal((await get(`/space/${place}`, ana)).status, 403);
  assert.deepEqual((await call('GET', `/learning/space/${place}`, undefined, tara.token)).data.attendance, { see: true, toTake: 0 });
  assert.deepEqual((await call('GET', `/learning/space/${place}`, undefined, bob.token)).data.attendance, { percent: 100, low: false });
});

test('earlier days only by those allowed; holidays, leave and the percentage', async () => {
  const { olga, tara, sam, ana, bob, place, k } = await setUp();
  for (const [n, w, status] of [[1, tara, 403], [-1, olga, 400], [1, olga, 200]] as [number, Who, number][]) assert.equal((await put(`/class/${k}`, w, { day: ago(n), rev: 0, marks: { [bob.id]: 'A' } })).status, status);
  assert.equal((await put(`/class/${k}`, olga, { day: '2026-02-31', rev: 0, marks: {} })).status, 400);
  await put(`/class/${k}`, olga, { day: ago(2), rev: 0, marks: { [bob.id]: 'E' } });
  await put(`/class/${k}`, olga, { day: ago(3), rev: 0, marks: { [bob.id]: 'A', [ana.id]: 'A' } });
  await put(`/class/${k}`, tara, { rev: 0, marks: { [bob.id]: 'L' } });
  const mine = async (w: Who) => (await get(`/space/${place}/record`, w)).data;
  // Bob: late, absent, on leave, absent. Leave is left out: 1 of 3.
  assert.deepEqual([(await mine(bob)).percent, (await mine(bob)).low, (await mine(ana)).percent], [33.3, true, 75]);
  // The day both were absent turns out to be a holiday.
  await Calendar.create({ institutionId: place, title: 'Holi', eventType: 'Holiday', date: new Date(Date.now() - 3 * 86400_000), createdBy: olga.id });
  assert.deepEqual([(await mine(bob)).percent, (await mine(ana)).percent], [50, 100]);
  assert.equal((await put(`/class/${k}`, olga, { day: ago(3), rev: 1, marks: {} })).message.includes('Holi'), true);
  // The institution decides; a plain teacher does not, unless their role lets them.
  assert.equal((await put(`/space/${place}/rules`, tara, { leaveCounts: true })).status, 403);
  assert.equal((await put(`/space/${place}/rules`, olga, { low: 101 })).status, 400);
  assert.equal((await put(`/space/${place}/rules`, olga, { leaveCounts: true, low: 30 })).status, 200);
  assert.deepEqual([(await mine(bob)).percent, (await mine(bob)).low], [33.3, false]);
  await Place.updateOne({ _id: place }, { roles: [{ name: 'Office', permissions: ['attendance.manage'] }] });
  const role = (await Place.findById(place)).roles[0]._id;
  await Member.updateOne({ userId: sam.id }, { roleId: role });
  assert.equal((await put(`/space/${place}/rules`, sam, { low: 80 })).status, 200);
  assert.equal((await put(`/class/${k}`, sam, { day: ago(1), rev: 1, marks: {} })).status, 200, 'and may correct an earlier day');
  // The report and its file.
  const rep = (await get(`/class/${k}/report`, tara)).data;
  assert.deepEqual([rep.taken, rep.students.map((s: any) => [s.displayName, s.P, s.A, s.L, s.E])], [3, [['ana', 3, 0, 0, 0], ['bob', 1, 0, 1, 1]]]);
  assert.equal(rep.sheets, undefined);
  const link = (await call('POST', `/attendance/class/${k}/download`, { month: ago(0).slice(0, 7) }, tara.token)).data.path;
  const file = await fetch(base + link);
  assert.ok((await file.text()).includes('bob'));
  assert.equal((await call('POST', `/attendance/class/${k}/download`, {}, ana.token)).status, 403);
  // Others' records are not for students, nor for teachers who do not teach them.
  assert.equal((await get(`/space/${place}/record?student=${bob.id}`, ana)).status, 403);
  assert.equal((await get(`/space/${place}/record?student=${bob.id}`, tara)).data.count.L, 1);
});

test('taken in each subject, and what goes when a class or an account goes', async () => {
  const { olga, tara, sam, ana, bob, place, k, maths, hindi } = await setUp();
  await put(`/space/${place}/rules`, olga, { by: 'subject' });
  const seen = (await get(`/class/${k}`, sam)).data;
  assert.deepEqual([seen.subject, seen.slots.length], ['Maths', 1]);
  assert.equal((await put(`/class/${k}`, sam, { subjectId: hindi, rev: 0, marks: {} })).status, 404);
  assert.equal((await put(`/class/${k}`, sam, { subjectId: maths, rev: 0, marks: { [bob.id]: 'A' } })).status, 200);
  assert.equal((await put(`/class/${k}`, tara, { subjectId: hindi, rev: 0, marks: {} })).status, 200);
  const r = (await get(`/space/${place}/record`, bob)).data;
  assert.deepEqual([r.percent, r.groups.map((g: any) => [g.title, g.percent])], [50, [['10 A · Maths', 0], ['10 A · Hindi', 100]]]);
  // The Maths teacher's report is about Maths alone.
  assert.deepEqual((await get(`/class/${k}/report`, sam)).data.students.map((s: any) => s.percent), [100, 0]);
  assert.equal((await get(`/space/${place}/record?student=${bob.id}`, sam)).data.percent, 0);
  // Erased accounts leave the sheets; a deleted class takes them along.
  const { AttendanceService } = await import('../services/attendance.service');
  await AttendanceService.forget(bob.id);
  assert.ok(!JSON.stringify(await Sheet.find().lean()).includes(bob.id));
  assert.equal((await get(`/space/${place}/record`, ana)).data.percent, 100);
  assert.equal((await call('DELETE', `/classes/${k}`, undefined, olga.token)).status, 200);
  assert.equal(await Sheet.countDocuments(), 0);
});
