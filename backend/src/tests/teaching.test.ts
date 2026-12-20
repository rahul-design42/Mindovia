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

// A class with its teacher (tess), a subject teacher (theo) and two students (sid, sal). sky is in the institution but not the class.
const classroom = async () => {
  const all = await setUp();
  const { id, tea, tea2, s1, s2 } = all;
  const cls = (await call('POST', '/classes', { institutionId: id, name: 'Batch A' }, tea.token)).data._id as string;
  await call('POST', `/classes/${cls}/subjects`, { name: 'Maths', teacherId: tea2.id }, tea.token);
  await call('PUT', `/classes/${cls}/students`, { studentIds: [s1.id, s2.id] }, tea.token);
  return { ...all, cls };
};
const soon = (hours: number) => new Date(Date.now() + hours * 3600_000).toISOString();

test('library: teachers of a class share notes and lectures, its students read them', async () => {
  const { id, cls, owner, tea, tea2, s1, s3, out } = await classroom();
  const other = (await call('POST', '/classes', { institutionId: id, name: 'Batch B' }, owner.token)).data._id;
  const add = (body: object, who: any) => call('POST', '/materials', { classId: cls, ...body }, who.token);

  // A note needs something to read; a lecture needs its link. Links must be web addresses.
  assert.equal((await add({ title: 'Empty' }, tea)).status, 400);
  assert.equal((await add({ kind: 'lecture', title: 'No link' }, tea)).status, 400);
  assert.equal((await add({ title: 'Bad', url: 'javascript:alert(1)' }, tea)).status, 400);
  assert.equal((await add({ text: 'No title' }, tea)).status, 400);
  assert.equal((await add({ title: 'X', text: 'y', subject: 'Chemistry' }, tea)).status, 400, 'not a subject of this class');
  const note = await add({ title: 'Chapter 1', text: 'Read pages 1 to 20.', subject: 'maths' }, tea);
  assert.equal(note.status, 201, note.raw);
  // The subject teacher adds too. A teacher with no part in the class, a student and an outsider do not.
  assert.equal((await add({ kind: 'lecture', title: 'Fractions', url: 'https://youtu.be/abc123' }, tea2)).status, 201);
  assert.equal((await call('POST', '/materials', { classId: other, title: 'T', text: 't' }, tea2.token)).status, 403);
  assert.equal((await add({ title: 'Mine', text: 'x' }, s1)).status, 403);
  assert.equal((await add({ title: 'Mine', text: 'x' }, out)).status, 403);

  // Students of the class see it, newest first, with the class's name. Others in the institution see nothing of it.
  const seen = await call('GET', `/materials?institutionId=${id}`, undefined, s1.token);
  assert.deepEqual(seen.data.items.map((m: any) => [m.title, m.kind, m.subject, m.class.name, m.by, m.canRemove]),
    [['Fractions', 'lecture', '', 'Batch A', 'theo', false], ['Chapter 1', 'note', 'Maths', 'Batch A', 'tess', false]]);
  assert.deepEqual(seen.data.classes.map((k: any) => [k.name, k.teaches]), [['Batch A', false]]);
  assert.equal((await call('GET', `/materials?institutionId=${id}`, undefined, s3.token)).data.items.length, 0);
  assert.equal((await call('GET', `/materials?institutionId=${id}&classId=${cls}`, undefined, s3.token)).status, 404);
  assert.equal((await call('GET', `/materials/${note.data._id}`, undefined, s3.token)).status, 403);
  assert.equal((await call('GET', `/materials/${note.data._id}`, undefined, s1.token)).data.text, 'Read pages 1 to 20.');
  assert.equal((await call('GET', `/materials?institutionId=${id}`, undefined, out.token)).status, 403);
  // Teachers see every class and where they may add.
  const mine = await call('GET', `/materials?institutionId=${id}`, undefined, tea2.token);
  assert.deepEqual(mine.data.classes.map((k: any) => [k.name, k.teaches, k.subjects]), [['Batch A', true, ['Maths']], ['Batch B', false, []]]);
  assert.equal((await call('GET', `/materials?institutionId=${id}&classId=${other}`, undefined, tea2.token)).data.items.length, 0);

  // Removing: teachers of the class, not students.
  assert.equal((await call('DELETE', `/materials/${note.data._id}`, undefined, s1.token)).status, 403);
  assert.equal((await call('DELETE', `/materials/${note.data._id}`, undefined, tea2.token)).status, 200);
  assert.equal((await call('GET', `/materials?institutionId=${id}`, undefined, s1.token)).data.items.length, 1);
});

test('homework: given, handed in, checked, given back', async () => {
  const { id, cls, owner, tea, tea2, s1, s2, s3 } = await classroom();
  const { HomeworkSubmission } = await import('../models/Homework');
  const Homework = (await import('../models/Homework')).default;
  const give = (body: object, who: any) => call('POST', '/homework', { classId: cls, ...body }, who.token);

  assert.equal((await give({ title: 'Late already', dueAt: soon(-1) }, tea)).status, 400);
  assert.equal((await give({ title: 'No time' }, tea)).status, 400);
  assert.equal((await give({ dueAt: soon(24) }, tea)).status, 400);
  assert.equal((await give({ title: 'Odd marks', dueAt: soon(24), maxMarks: 2.5 }, tea)).status, 400);
  assert.equal((await give({ title: 'Not mine', dueAt: soon(24) }, s1)).status, 403);
  const made = await give({ title: 'Exercise 4', instructions: 'Questions 1 to 10.', subject: 'Maths', dueAt: soon(24), maxMarks: 10 }, tea2);
  assert.equal(made.status, 201, made.raw);
  const hw = made.data._id as string;
  const plain = (await give({ title: 'Read chapter 2', dueAt: soon(48) }, tea)).data._id as string;

  // The student's list says what is still to do. Someone outside the class sees none of it.
  const list = async (who: any) => (await call('GET', `/homework?institutionId=${id}`, undefined, who.token)).data.items as any[];
  assert.deepEqual((await list(s1)).map((h) => [h.title, h.state, h.class.name]), [['Read chapter 2', 'todo', 'Batch A'], ['Exercise 4', 'todo', 'Batch A']]);
  assert.equal((await list(s3)).length, 0);
  assert.equal((await call('GET', `/homework/${hw}`, undefined, s3.token)).status, 403);
  assert.deepEqual((await list(tea)).map((h) => [h.title, h.students, h.handedIn, h.toCheck]), [['Read chapter 2', 2, 0, 0], ['Exercise 4', 2, 0, 0]]);

  // The institution's front page counts what is waiting.
  const front = async (who: any) => (await call('GET', `/learning/space/${id}`, undefined, who.token)).data;
  assert.deepEqual([(await front(s1)).homeworkToDo, (await front(s3)).homeworkToDo, (await front(tea2)).homeworkToCheck], [2, 0, 0]);

  // Handing in: something must be there; teachers do not hand in; it can be changed until checked.
  const hand = (who: any, body: object, which = hw) => call('PUT', `/homework/${which}/submission`, body, who.token);
  assert.equal((await hand(s1, { text: '  ' })).status, 400);
  assert.equal((await hand(tea, { text: 'x' })).status, 403);
  assert.equal((await hand(s3, { text: 'x' })).status, 403);
  let mine = await hand(s1, { text: 'My answers' });
  assert.deepEqual([mine.status, mine.data.text, mine.data.late, mine.data.checked], [200, 'My answers', false, null]);
  assert.equal((await hand(s1, { text: 'Better answers' })).status, 200);
  assert.equal(await HomeworkSubmission.countDocuments({ homeworkId: hw }), 1, 'changed, not handed in twice');
  let one = (await call('GET', `/homework/${hw}`, undefined, s1.token)).data;
  assert.deepEqual([one.state, one.my.text, one.students, one.teaches, one.by], ['submitted', 'Better answers', undefined, false, 'theo']);

  // The teacher sees the whole class, work to check first; and one student's work.
  one = (await call('GET', `/homework/${hw}`, undefined, tea.token)).data;
  assert.deepEqual(one.students.map((p: any) => [p.displayName, p.state]), [['sid', 'submitted'], ['sal', 'todo']]);
  assert.equal(one.my, undefined);
  const sub = `/homework/${hw}/submissions/${s1.id}`;
  assert.equal((await call('GET', sub, undefined, tea.token)).data.submission.text, 'Better answers');
  assert.equal((await call('GET', sub, undefined, s2.token)).status, 403, 'not another student');
  assert.equal((await call('GET', `/homework/${hw}/submissions/${s3.id}`, undefined, tea.token)).status, 404, 'not in the class');
  assert.equal((await call('GET', `/homework/${hw}/submissions/${s2.id}`, undefined, tea.token)).data.submission, null);

  assert.deepEqual([(await front(s1)).homeworkToDo, (await front(tea2)).homeworkToCheck, (await front(tea)).homeworkToCheck], [1, 1, 0]);
  // Checking: marks within the homework's, halves allowed; nothing to check where nothing was handed in.
  const mark = (student: any, body: object, who = tea, which = hw) => call('PUT', `/homework/${which}/submissions/${student.id}/check`, body, who.token);
  assert.equal((await mark(s1, { marks: 11 })).status, 400);
  assert.equal((await mark(s1, { marks: 7.3 })).status, 400);
  assert.equal((await mark(s1, { remark: 'No marks' })).status, 400);
  assert.equal((await mark(s2, { marks: 5 })).status, 400);
  assert.equal((await mark(s1, { marks: 8 }, s2)).status, 403);
  const done = await mark(s1, { marks: 7.5, remark: 'Good. Redo question 3.' });
  assert.deepEqual([done.status, done.data.checked.marks, done.data.checked.remark], [200, 7.5, 'Good. Redo question 3.']);
  assert.deepEqual((await list(s1)).map((h) => [h.state, h.marks]), [['todo', null], ['checked', 7.5]]);
  assert.deepEqual((await list(tea)).map((h) => [h.handedIn, h.toCheck]), [[0, 0], [1, 0]]);
  assert.equal((await hand(s1, { text: 'Again' })).status, 400, 'checked work is not changed');
  // Given back, it can be done again.
  assert.equal((await mark(s1, { undo: true })).status, 200);
  assert.equal((await hand(s1, { text: 'Again' })).status, 200);
  assert.equal((await mark(s1, { marks: 9 })).status, 200);
  // Homework without marks is checked with a remark alone.
  assert.equal((await hand(s2, { text: 'Read it' }, plain)).status, 200);
  assert.equal((await mark(s2, { remark: 'Fine' }, tea, plain)).data.checked.marks, null);

  // After the time is up: missing for those who did not hand in, late for those who do then.
  await Homework.updateOne({ _id: hw }, { dueAt: new Date(Date.now() - 60_000) });
  assert.equal((await list(s2)).find((h) => h.title === 'Exercise 4').state, 'missing');
  mine = await hand(s2, { text: 'Sorry' });
  assert.deepEqual([mine.status, mine.data.late], [200, true]);
  assert.deepEqual((await call('GET', `/homework/${hw}`, undefined, tea.token)).data.students.map((p: any) => [p.displayName, p.state, p.late]),
    [['sal', 'submitted', true], ['sid', 'checked', false]]);

  // Changing it: a teacher of the class. The marks cannot drop below what was given; a past time may stay as it is.
  const change = (body: object, who = tea) => call('PATCH', `/homework/${hw}`, body, who.token);
  assert.equal((await change({ title: 'x' }, s1)).status, 403);
  assert.equal((await change({ maxMarks: 5 })).status, 400);
  assert.equal((await change({ maxMarks: 0 })).status, 400);
  assert.equal((await change({ dueAt: soon(-2) })).status, 400);
  assert.equal((await change({ title: 'Exercise 4 (all)', maxMarks: 20 })).status, 200);
  assert.equal((await change({ dueAt: soon(5) })).status, 200);
  one = (await call('GET', `/homework/${hw}`, undefined, s1.token)).data;
  assert.deepEqual([one.title, one.maxMarks, one.my.checked.marks], ['Exercise 4 (all)', 20, 9]);

  // A student who leaves the class is no longer counted. Removing homework removes what was handed in.
  await call('PUT', `/classes/${cls}/students`, { studentIds: [s1.id] }, tea.token);
  assert.deepEqual((await list(tea)).find((h) => h.title.startsWith('Exercise')).handedIn, 1);
  assert.equal((await call('DELETE', `/homework/${hw}`, undefined, s1.token)).status, 403);
  assert.equal((await call('DELETE', `/homework/${hw}`, undefined, tea.token)).status, 200);
  assert.equal(await HomeworkSubmission.countDocuments({ homeworkId: hw }), 0);
  // Deleting the class takes its library and homework with it.
  await call('POST', '/materials', { classId: cls, title: 'N', text: 't' }, tea.token);
  assert.equal((await call('DELETE', `/classes/${cls}`, undefined, owner.token)).status, 200);
  const Material = (await import('../models/Material')).default;
  assert.deepEqual([await Material.countDocuments(), await Homework.countDocuments(), await HomeworkSubmission.countDocuments()], [0, 0, 0]);
});
