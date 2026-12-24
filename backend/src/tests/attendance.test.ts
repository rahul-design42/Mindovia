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
  const ExcelJSCheck = (await import('exceljs')).default;
  const checkWb = new ExcelJSCheck.Workbook();
  await checkWb.xlsx.load(Buffer.from(await file.arrayBuffer()) as any);
  const names = checkWb.worksheets[0].getColumn(1).values;
  assert.ok(Array.isArray(names) && names.includes('bob'));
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

test('elective subjects only show enrolled students in attendance, delegates, and reports', async () => {
  const { olga, tara, sam, ana, bob, place } = await setUp();
  const cls = await Class.create({
    institutionId: place,
    name: '12 Sci',
    teacherId: tara.id,
    students: [ana.id, bob.id],
    attendanceBy: 'subject',
    subjects: [
      { name: 'CoreMath', teacherId: tara.id, mode: 'core', students: [] },
      { name: 'ElectiveArt', teacherId: sam.id, mode: 'elective', students: [] }
    ],
    inviteLink: 'y',
    classCode: 'SELEC111'
  });
  const k = String(cls._id);
  const coreId = String(cls.subjects[0]._id);
  const elecId = String(cls.subjects[1]._id);

  // 1. Core subject shows both class students.
  const coreSheet = await get(`/class/${k}?subject=${coreId}`, tara);
  assert.equal(coreSheet.status, 200, coreSheet.raw);
  assert.deepEqual(coreSheet.data.students.map((s: any) => s.displayName), ['ana', 'bob']);

  // 2. Elective subject with 0 enrolled students shows NO students (not ana or bob).
  const emptyElec = await get(`/class/${k}?subject=${elecId}`, sam);
  assert.equal(emptyElec.status, 200, emptyElec.raw);
  assert.deepEqual(emptyElec.data.students, []);

  // 3. Cannot save attendance on an empty elective.
  const saveEmpty = await put(`/class/${k}`, sam, { subjectId: elecId, rev: 0, marks: {} });
  assert.equal(saveEmpty.status, 400, saveEmpty.raw);
  assert.ok(saveEmpty.message.toLowerCase().includes('subject'), saveEmpty.message);

  // 4. Empty elective does NOT count toward teacher's pending attendance tile.
  const samTileEmpty = (await call('GET', `/learning/space/${place}`, undefined, sam.token)).data.attendance;
  assert.equal(samTileEmpty.toTake, 0);

  // 5. Mark attendance in CoreMath: ana present, bob absent.
  const saveCore = await put(`/class/${k}`, tara, { subjectId: coreId, rev: 0, marks: { [bob.id]: 'A' } });
  assert.equal(saveCore.status, 200, saveCore.raw);

  // 6. ElectiveArt STILL shows 0 students after CoreMath attendance was taken!
  const stillEmptyElec = await get(`/class/${k}?subject=${elecId}`, tara);
  assert.deepEqual(stillEmptyElec.data.students, []);

  // 7. Enroll ONLY ana in ElectiveArt.
  const enroll = await call('PUT', `/classes/${k}/subjects/${elecId}/students`, { studentIds: [ana.id] }, tara.token);
  assert.equal(enroll.status, 200, enroll.raw);

  // 8. ElectiveArt now counts as pending for sam.
  const samTileNow = (await call('GET', `/learning/space/${place}`, undefined, sam.token)).data.attendance;
  assert.equal(samTileNow.toTake, 1);

  // 9. ElectiveArt sheet shows ONLY ana (never bob).
  const elecSheet = await get(`/class/${k}?subject=${elecId}`, sam);
  assert.deepEqual(elecSheet.data.students.map((s: any) => s.displayName), ['ana']);

  // 10. Force-saving a mark for non-enrolled bob in ElectiveArt is rejected (409).
  const forceBob = await put(`/class/${k}`, sam, { subjectId: elecId, rev: 0, marks: { [bob.id]: 'P' } });
  assert.equal(forceBob.status, 409, forceBob.raw);

  // 11. Cannot assign non-enrolled bob as attendance delegate for ElectiveArt.
  const badDelegate = await call('PUT', `/classes/${k}/subjects/${elecId}/attendance-delegates`, { studentIds: [bob.id] }, tara.token);
  assert.equal(badDelegate.status, 400, badDelegate.raw);

  // 12. Assign enrolled ana as delegate; ana can take ElectiveArt but NOT CoreMath.
  const goodDelegate = await call('PUT', `/classes/${k}/subjects/${elecId}/attendance-delegates`, { studentIds: [ana.id] }, tara.token);
  assert.equal(goodDelegate.status, 200, goodDelegate.raw);
  const anaElec = await get(`/class/${k}?subject=${elecId}`, ana);
  assert.equal(anaElec.status, 200, anaElec.raw);
  assert.deepEqual(anaElec.data.students.map((s: any) => s.displayName), ['ana']);
  assert.equal((await get(`/class/${k}?subject=${coreId}`, ana)).status, 404);
  assert.equal((await put(`/class/${k}`, ana, { subjectId: elecId, rev: 0, marks: {} })).status, 200);

  // 13. Sam's report for ElectiveArt shows ONLY ana.
  const samReport = await get(`/class/${k}/report`, sam);
  assert.equal(samReport.status, 200, samReport.raw);
  assert.deepEqual(samReport.data.students.map((s: any) => s.displayName), ['ana']);

  // 14. Remove ana from ElectiveArt -> delegate pruned, ana loses access, past day keeps history as left:true, new day is empty.
  const unenroll = await call('PUT', `/classes/${k}/subjects/${elecId}/students`, { studentIds: [] }, tara.token);
  assert.equal(unenroll.status, 200, unenroll.raw);
  assert.equal((await get(`/class/${k}?subject=${elecId}`, ana)).status, 403);
  const pastSheet = await get(`/class/${k}?subject=${elecId}&day=${ago(0)}`, sam);
  assert.deepEqual(pastSheet.data.students.map((s: any) => [s.displayName, s.left]), [['ana', true]]);
  const yesterdaySheet = await get(`/class/${k}?subject=${elecId}&day=${ago(1)}`, olga);
  assert.deepEqual(yesterdaySheet.data.students, []);

  // 15. Switching CoreMath from core -> elective immediately hides class students until enrolled.
  const toElective = await call('PATCH', `/classes/${k}/subjects/${coreId}`, { mode: 'elective' }, tara.token);
  assert.equal(toElective.status, 200, toElective.raw);
  const coreYesterday = await get(`/class/${k}?subject=${coreId}&day=${ago(1)}`, olga);
  assert.deepEqual(coreYesterday.data.students, []);

  // 16. Removing a student from the whole class prunes them from elective students & delegates.
  assert.equal((await call('PUT', `/classes/${k}/subjects/${elecId}/students`, { studentIds: [ana.id, bob.id] }, tara.token)).status, 200);
  assert.equal((await call('PUT', `/classes/${k}/subjects/${elecId}/attendance-delegates`, { studentIds: [bob.id] }, tara.token)).status, 200);
  assert.equal((await call('PUT', `/classes/${k}/students`, { studentIds: [ana.id] }, tara.token)).status, 200);
  const afterRemoveBob = await get(`/class/${k}?subject=${elecId}&day=${ago(1)}`, tara);
  assert.deepEqual(afterRemoveBob.data.students.map((s: any) => s.displayName), ['ana']);
  assert.equal((await get(`/class/${k}?subject=${elecId}&day=${ago(1)}`, bob)).status, 403);
});

test('untaken previous dates stay unmarked, explicit saves do not auto-mark present, and delegates cannot pick previous dates', async () => {
  const { olga, tara, ana, bob, place } = await setUp();
  const cls = await Class.create({
    institutionId: place,
    name: '11 A',
    teacherId: tara.id,
    students: [ana.id, bob.id],
    attendanceBy: 'subject',
    subjects: [
      { name: 'Physics', teacherId: tara.id, mode: 'core', students: [], attendanceDelegates: [ana.id] }
    ],
    inviteLink: 'z',
    classCode: 'SDEL1111'
  });
  const k = String(cls._id);
  const physId = String(cls.subjects[0]._id);

  // 1. Save attendance TODAY explicitly for ana only (bob left unmarked).
  const emptyExplicit = await put(`/class/${k}`, tara, { day: ago(0), subjectId: physId, rev: 0, explicit: true, marks: {} });
  assert.equal(emptyExplicit.status, 400, emptyExplicit.raw);

  const partialSave = await put(`/class/${k}`, tara, { day: ago(0), subjectId: physId, rev: 0, explicit: true, marks: { [ana.id]: 'P' } });
  assert.equal(partialSave.status, 200, partialSave.raw);

  const todaySheet = await get(`/class/${k}?subject=${physId}&day=${ago(0)}`, tara);
  assert.equal(todaySheet.status, 200, todaySheet.raw);
  assert.equal(todaySheet.data.rev, 1);
  assert.equal(todaySheet.data.canPickDay, true);
  assert.deepEqual(todaySheet.data.students.map((s: any) => [s.displayName, s.mark]), [['ana', 'P'], ['bob', null]]);

  // 2. Previous date where attendance was NOT taken has rev=0 and every student has mark=null (never 'P').
  const prevSheet = await get(`/class/${k}?subject=${physId}&day=${ago(1)}`, olga);
  assert.equal(prevSheet.status, 200, prevSheet.raw);
  assert.equal(prevSheet.data.rev, 0);
  assert.equal(prevSheet.data.canPickDay, true);
  assert.deepEqual(prevSheet.data.students.map((s: any) => [s.displayName, s.mark]), [['ana', null], ['bob', null]]);

  // 3. Report counts only ana's explicit Present mark (bob has no fake Present).
  const report = await get(`/class/${k}/report`, tara);
  assert.equal(report.status, 200, report.raw);
  assert.deepEqual(report.data.students.map((s: any) => [s.displayName, s.P, s.A]), [['ana', 1, 0], ['bob', 0, 0]]);

  // 4. Delegated student can open TODAY and sees canPickDay: false.
  const delToday = await get(`/class/${k}?subject=${physId}&day=${ago(0)}`, ana);
  assert.equal(delToday.status, 200, delToday.raw);
  assert.equal(delToday.data.canPickDay, false);
  assert.equal(delToday.data.canSave, true);

  // 5. Delegated student CANNOT open or save a PREVIOUS date (403).
  const delPrevGet = await get(`/class/${k}?subject=${physId}&day=${ago(1)}`, ana);
  assert.equal(delPrevGet.status, 403, delPrevGet.raw);
  const delPrevPut = await put(`/class/${k}`, ana, { day: ago(1), subjectId: physId, rev: 0, explicit: true, marks: { [ana.id]: 'P' } });
  assert.equal(delPrevPut.status, 403, delPrevPut.raw);

  // 6. Delegated student CANNOT open or save a FUTURE date (403).
  const delFutureGet = await get(`/class/${k}?subject=${physId}&day=${ago(-1)}`, ana);
  assert.equal(delFutureGet.status, 403, delFutureGet.raw);
  const delFuturePut = await put(`/class/${k}`, ana, { day: ago(-1), subjectId: physId, rev: 0, explicit: true, marks: { [ana.id]: 'P' } });
  assert.equal(delFuturePut.status, 403, delFuturePut.raw);

  // 7. Delegated student CAN save TODAY explicitly.
  const delTodayPut = await put(`/class/${k}`, ana, { day: ago(0), subjectId: physId, rev: 1, explicit: true, marks: { [ana.id]: 'P', [bob.id]: 'A' } });
  assert.equal(delTodayPut.status, 200, delTodayPut.raw);
  const updatedToday = await get(`/class/${k}?subject=${physId}&day=${ago(0)}`, tara);
  assert.deepEqual(updatedToday.data.students.map((s: any) => [s.displayName, s.mark]), [['ana', 'P'], ['bob', 'A']]);

  // 8. Owner/staff CAN still view and explicitly mark a previous date if needed.
  const ownerPrevPut = await put(`/class/${k}`, olga, { day: ago(2), subjectId: physId, rev: 0, explicit: true, marks: { [bob.id]: 'A' } });
  assert.equal(ownerPrevPut.status, 200, ownerPrevPut.raw);
  const ownerPrevGet = await get(`/class/${k}?subject=${physId}&day=${ago(2)}`, olga);
  assert.deepEqual(ownerPrevGet.data.students.map((s: any) => [s.displayName, s.mark]), [['ana', null], ['bob', 'A']]);
});

test('non-profile (guest) students work in core subjects, elective selection, attendance, and reports', async () => {
  const { olga, tara, sam, ana, place } = await setUp();
  const cls = await Class.create({
    institutionId: place,
    name: '9 B',
    teacherId: tara.id,
    students: [ana.id],
    guestStudents: [],
    attendanceBy: 'subject',
    subjects: [
      { name: 'History', teacherId: tara.id, mode: 'core', students: [] },
      { name: 'Music', teacherId: sam.id, mode: 'elective', students: [] }
    ],
    inviteLink: 'g',
    classCode: 'SGST1111'
  });
  const k = String(cls._id);
  const coreId = String(cls.subjects[0]._id);
  const elecId = String(cls.subjects[1]._id);

  // 1. Add two non-profile students to the class.
  const addRohan = await call('POST', `/classes/${k}/guest-students`, { name: 'Rohan' }, tara.token);
  const addPriya = await call('POST', `/classes/${k}/guest-students`, { name: 'Priya' }, tara.token);
  assert.equal(addRohan.status, 201, addRohan.raw);
  assert.equal(addPriya.status, 201, addPriya.raw);
  const rohanId = String(addRohan.data._id);
  const priyaId = String(addPriya.data._id);

  // 2. Core subject automatically includes registered + guest students.
  const coreSheet = await get(`/class/${k}?subject=${coreId}`, tara);
  assert.equal(coreSheet.status, 200, coreSheet.raw);
  assert.deepEqual(
    coreSheet.data.students.map((s: any) => [s.displayName, s.guest]),
    [['ana', false], ['Priya', true], ['Rohan', true]]
  );

  // 3. Empty elective still shows NO students (neither ana nor guests).
  const emptyElec = await get(`/class/${k}?subject=${elecId}`, sam);
  assert.deepEqual(emptyElec.data.students, []);

  // 4. Enroll ONLY guest student Rohan in elective Music.
  const enrollGuest = await call('PUT', `/classes/${k}/subjects/${elecId}/students`, { studentIds: [rohanId] }, tara.token);
  assert.equal(enrollGuest.status, 200, enrollGuest.raw);
  const elecSheet = await get(`/class/${k}?subject=${elecId}`, sam);
  assert.deepEqual(
    elecSheet.data.students.map((s: any) => [s.displayName, s.guest]),
    [['Rohan', true]]
  );

  // 5. Save explicit attendance for Rohan (guest) without crashing NotifyService.
  const saveGuest = await put(`/class/${k}`, sam, { day: ago(0), subjectId: elecId, rev: 0, explicit: true, marks: { [rohanId]: 'A' } });
  assert.equal(saveGuest.status, 200, saveGuest.raw);

  // 6. Reports include guest students properly.
  const elecReport = await get(`/class/${k}/report`, sam);
  assert.equal(elecReport.status, 200, elecReport.raw);
  assert.deepEqual(elecReport.data.students.map((s: any) => [s.displayName, s.guest, s.A, s.percent]), [['Rohan', true, 1, 0]]);
  const fullReport = await get(`/class/${k}/report`, tara);
  assert.deepEqual(fullReport.data.students.map((s: any) => s.displayName), ['ana', 'Priya', 'Rohan']);

  // 7. Guest students cannot be assigned as attendance delegates (no login account).
  const badDel = await call('PUT', `/classes/${k}/subjects/${elecId}/attendance-delegates`, { studentIds: [rohanId] }, tara.token);
  assert.equal(badDel.status, 400, badDel.raw);

  // 8. Removing guest student Rohan from class prunes him from Music and hides him on new days.
  const rmRohan = await call('DELETE', `/classes/${k}/guest-students/${rohanId}`, undefined, tara.token);
  assert.equal(rmRohan.status, 200, rmRohan.raw);
  const clsDetail = await call('GET', `/classes/${k}`, undefined, tara.token);
  const music = clsDetail.data.subjects.find((s: any) => s._id === elecId);
  assert.deepEqual(music.students, []);
  const nextDay = await get(`/class/${k}?subject=${elecId}&day=${ago(1)}`, olga);
  assert.deepEqual(nextDay.data.students, []);
  const coreAfter = await get(`/class/${k}?subject=${coreId}`, tara);
  assert.deepEqual(coreAfter.data.students.map((s: any) => s.displayName), ['ana', 'Priya']);
});

test('attendance mode is locked at creation, overview matches mode, and subject reports calculate per subject (never blended)', async () => {
  const { olga, tara, sam, ana, place } = await setUp();

  // 1. Create one subject-wise class and one complete-class via API.
  const subMade = await call('POST', '/classes', { institutionId: place, name: 'Sci-Sub', attendanceBy: 'subject' }, tara.token);
  const clsMade = await call('POST', '/classes', { institutionId: place, name: 'Art-Cls', attendanceBy: 'class' }, tara.token);
  assert.equal(subMade.status, 201, subMade.raw);
  assert.equal(clsMade.status, 201, clsMade.raw);
  const subK = String(subMade.data._id);
  const clsK = String(clsMade.data._id);

  // 2. Changing attendanceBy after creation is rejected (400).
  assert.equal((await call('PATCH', `/classes/${subK}`, { attendanceBy: 'class' }, tara.token)).status, 400);
  assert.equal((await call('PATCH', `/classes/${clsK}`, { attendanceBy: 'subject' }, tara.token)).status, 400);
  // Sending the same value or omitting it still works.
  assert.equal((await call('PATCH', `/classes/${subK}`, { name: 'Sci-Sub-Updated', attendanceBy: 'subject' }, tara.token)).status, 200);
  assert.equal((await call('PATCH', `/classes/${clsK}`, { name: 'Art-Cls-Updated' }, tara.token)).status, 200);

  // 3. Add student ana and two subjects to Sci-Sub.
  await call('PUT', `/classes/${subK}/students`, { studentIds: [ana.id] }, tara.token);
  await call('PUT', `/classes/${clsK}/students`, { studentIds: [ana.id] }, tara.token);
  const mathRes = await call('POST', `/classes/${subK}/subjects`, { name: 'Maths', teacherId: tara.id }, tara.token);
  const sciRes = await call('POST', `/classes/${subK}/subjects`, { name: 'Science', teacherId: sam.id }, tara.token);
  const mathId = String(mathRes.data._id);
  const sciId = String(sciRes.data._id);

  // 4. Overview returns attendanceBy per class and subject slots only for subject-wise class.
  const overview = (await get(`/space/${place}`, olga)).data;
  const subRow = overview.classes.find((x: any) => String(x._id) === subK);
  const clsRow = overview.classes.find((x: any) => String(x._id) === clsK);
  assert.equal(subRow.attendanceBy, 'subject');
  assert.equal(subRow.slots.length, 2);
  assert.equal(clsRow.attendanceBy, 'class');
  assert.equal(clsRow.slots.length, 1);

  // 5. Mark ana Present in Maths and Absent in Science.
  assert.equal((await put(`/class/${subK}`, tara, { day: ago(0), subjectId: mathId, rev: 0, explicit: true, marks: { [ana.id]: 'P' } })).status, 200);
  assert.equal((await put(`/class/${subK}`, sam, { day: ago(0), subjectId: sciId, rev: 0, explicit: true, marks: { [ana.id]: 'A' } })).status, 200);

  // 6. Per-subject reports show 100% for Maths and 0% for Science (NOT blended 50%).
  const mathReport = await get(`/class/${subK}/report?subject=${mathId}`, tara);
  assert.equal(mathReport.status, 200, mathReport.raw);
  assert.equal(mathReport.data.subject.name, 'Maths');
  assert.deepEqual(mathReport.data.students.map((s: any) => [s.displayName, s.P, s.A, s.percent]), [['ana', 1, 0, 100]]);

  const sciReport = await get(`/class/${subK}/report?subject=${sciId}`, sam);
  assert.equal(sciReport.status, 200, sciReport.raw);
  assert.equal(sciReport.data.subject.name, 'Science');
  assert.deepEqual(sciReport.data.students.map((s: any) => [s.displayName, s.P, s.A, s.percent]), [['ana', 0, 1, 0]]);

  // 7. Subject teacher cannot view another subject's report (403); unknown subject returns 404.
  assert.equal((await get(`/class/${subK}/report?subject=${mathId}`, sam)).status, 403);
  assert.equal((await get(`/class/${subK}/report?subject=000000000000000000000001`, olga)).status, 404);

  // 8. Scoped Excel download link works for a specific subject.
  const dl = await call('POST', `/attendance/class/${subK}/download`, { subjectId: mathId, month: ago(0).slice(0, 7) }, tara.token);
  assert.equal(dl.status, 200, dl.raw);
  assert.ok(dl.data.path);

  // 9. Register fills in unmarked past days between first marked day and today.
  const pastMark = await put(`/class/${subK}`, olga, { day: ago(2), subjectId: mathId, rev: 0, explicit: true, marks: { [ana.id]: 'P' } });
  assert.equal(pastMark.status, 200, pastMark.raw);
  const regReport = await get(`/class/${subK}/report?subject=${mathId}`, tara);
  assert.equal(regReport.status, 200, regReport.raw);
  assert.deepEqual(
    regReport.data.register.map((d: any) => [d.day, d.taken, d.marks[ana.id] ?? null]),
    [
      [ago(2), true, 'P'],
      [ago(1), false, null],
      [ago(0), true, 'P']
    ]
  );

  // 10. Styled Excel export drops Username/Late/On leave/Legend, omits subject name from date header, and applies green/red fills.
  const ExcelJS = (await import('exceljs')).default;
  const { AttendanceService } = await import('../services/attendance.service');
  const xlsxSci = await AttendanceService.file(subK, sam.id, '', undefined, undefined, sciId);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsxSci.body as any);
  const ws = wb.worksheets[0];
  const headers = (ws.getRow(1).values as any[]).slice(1);
  assert.deepEqual(headers.slice(0, 4), ['Name', 'Present', 'Absent', 'Percent']);
  assert.ok(!headers.some((h) => String(h).includes('Username') || String(h).includes('Late') || String(h).includes('leave')));
  assert.ok(!headers.some((h) => String(h).includes('Science')));
  assert.ok(/^\d{1,2} [A-Z][a-z]{2} '\d{2}$/.test(String(headers[4])), `bad date header: ${headers[4]}`);
  assert.equal(ws.rowCount, 2, 'header + 1 student row, no legend');
  assert.equal(ws.getRow(2).getCell(5).value, 'A');
  assert.equal((ws.getRow(2).getCell(5).fill as any)?.fgColor?.argb, 'FFFFE1DC');
  assert.equal(ws.getRow(1).getCell(5).fill?.type, 'pattern');

  const xlsxMath = await AttendanceService.file(subK, tara.id, '', undefined, undefined, mathId);
  const wbMath = new ExcelJS.Workbook();
  await wbMath.xlsx.load(xlsxMath.body as any);
  const wsMath = wbMath.worksheets[0];
  assert.equal(wsMath.getRow(2).getCell(5).value, 'P');
  assert.equal((wsMath.getRow(2).getCell(5).fill as any)?.fgColor?.argb, 'FFE3F6EA');
  assert.equal(wsMath.getRow(2).getCell(6).value, '–');
  assert.equal(wsMath.getRow(2).getCell(7).value, 'P');
});

test('minimum attendance policy is isolated per subject and per class', async () => {
  const { olga, tara, sam, ana, place } = await setUp();
  const subMade = await call('POST', '/classes', { institutionId: place, name: 'SubCls', attendanceBy: 'subject' }, tara.token);
  const clsMade = await call('POST', '/classes', { institutionId: place, name: 'WholeCls', attendanceBy: 'class' }, tara.token);
  const subK = String(subMade.data._id);
  const clsK = String(clsMade.data._id);
  await call('PUT', `/classes/${subK}/students`, { studentIds: [ana.id] }, tara.token);
  await call('PUT', `/classes/${clsK}/students`, { studentIds: [ana.id] }, tara.token);
  const mathId = String((await call('POST', `/classes/${subK}/subjects`, { name: 'Maths', teacherId: tara.id }, tara.token)).data._id);
  const sciId = String((await call('POST', `/classes/${subK}/subjects`, { name: 'Science', teacherId: sam.id }, tara.token)).data._id);

  // Set Maths min to 90% and WholeCls min to 60%; Science stays at institution default (75%).
  assert.equal((await put(`/class/${subK}/min`, tara, { subjectId: mathId, low: 90 })).status, 200);
  assert.equal((await put(`/class/${clsK}/min`, tara, { low: 60 })).status, 200);

  // Reject unauthorized / invalid changes.
  assert.equal((await put(`/class/${subK}/min`, sam, { subjectId: mathId, low: 50 })).status, 403);
  assert.equal((await put(`/class/${subK}/min`, tara, { subjectId: mathId, low: 101 })).status, 400);
  assert.equal((await put(`/class/${subK}/min`, tara, { subjectId: mathId, low: -5 })).status, 400);
  assert.equal((await put(`/class/${subK}/min`, olga, { subjectId: '000000000000000000000001', low: 50 })).status, 404);

  // Verify each report has its OWN isolated minimum.
  const mathRep = (await get(`/class/${subK}/report?subject=${mathId}`, tara)).data;
  const sciRep = (await get(`/class/${subK}/report?subject=${sciId}`, sam)).data;
  const clsRep = (await get(`/class/${clsK}/report`, tara)).data;
  assert.equal(mathRep.rules.low, 90);
  assert.equal(sciRep.rules.low, 75);
  assert.equal(clsRep.rules.low, 60);

  // Mark 3P + 1A (= 75%) in Maths, Science, and WholeCls -> ONLY Maths flags ana as low (< 90%).
  for (const [d, m] of [[ago(3), 'P'], [ago(2), 'P'], [ago(1), 'P'], [ago(0), 'A']] as const) {
    assert.equal((await put(`/class/${subK}`, olga, { day: d, subjectId: mathId, rev: 0, explicit: true, marks: { [ana.id]: m } })).status, 200);
    assert.equal((await put(`/class/${subK}`, olga, { day: d, subjectId: sciId, rev: 0, explicit: true, marks: { [ana.id]: m } })).status, 200);
    assert.equal((await put(`/class/${clsK}`, olga, { day: d, rev: 0, explicit: true, marks: { [ana.id]: m } })).status, 200);
  }
  assert.equal((await get(`/class/${subK}/report?subject=${mathId}`, tara)).data.students[0].low, true);
  assert.equal((await get(`/class/${subK}/report?subject=${sciId}`, sam)).data.students[0].low, false);
  assert.equal((await get(`/class/${clsK}/report`, tara)).data.students[0].low, false);
});
