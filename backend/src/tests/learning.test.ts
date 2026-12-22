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


let Record: any, Attempt: any;
const q = (sectionId: string, text: string, more: object = {}) => ({
  sectionId, type: 'SINGLE_CORRECT', text, options: ['3', '4', '5', '6'], correct: ['B'], marks: 2, negativeMarks: 0.5, explanation: 'Because.', ...more
});
/** A published private exam: three Polity questions (two on Federalism), one History, one untagged, one written. */
const exam = async (token: string) => {
  const id = (await call('POST', '/exams', { title: 'Mock 1' }, token)).data._id as string;
  const section = (await call('GET', `/exams/${id}/edit`, undefined, token)).data.sections[0]._id as string;
  const add = async (body: object) => {
    const r = await call('POST', `/exams/${id}/questions`, body, token);
    assert.equal(r.status, 201, r.raw);
    return r.data._id as string;
  };
  const ids = {
    fed1: await add(q(section, 'Fed 1', { subject: 'Polity', topic: 'Federalism' })),
    fed2: await add(q(section, 'Fed 2', { subject: ' Polity ', topic: 'Federalism' })),
    parl: await add(q(section, 'Parl', { subject: 'Polity', topic: 'Parliament' })),
    hist: await add(q(section, 'Hist', { subject: 'History' })),
    plain: await add(q(section, 'Plain', { type: 'MULTIPLE_CORRECT', correct: ['A', 'B'] })),
    essay: await add({ sectionId: section, type: 'DESCRIPTIVE', text: 'Explain.', marks: 10, subject: 'Polity' })
  };
  return { id, section, ...ids };
};
const publish = async (id: string, token: string) => assert.equal((await call('POST', `/exams/${id}/publish`, {}, token)).status, 200);
const check = (questionId: string, selected: string[], token: string) => call('POST', '/practice/answers', { questionId, selected }, token);

test('practice: the pool, a session and checked answers', async () => {
  Record = (await import('../modules/exam/models/QuestionRecord')).default;
  Attempt = (await import('../modules/exam/models/ExamAttempt')).default;
  const ann = await signUp('ann'), bob = await signUp('bob');
  const e = await exam(ann.token);

  // Subjects and topics come back to the editor, trimmed, and are offered again.
  const edit = await call('GET', `/exams/${e.id}/edit`, undefined, ann.token);
  assert.deepEqual([edit.data.questions[1].subject, edit.data.questions[1].topic, edit.data.questions[4].subject], ['Polity', 'Federalism', '']);
  assert.deepEqual(edit.data.tags, [{ subject: 'History', topics: [] }, { subject: 'Polity', topics: ['Federalism', 'Parliament'] }]);

  // A draft is not practised.
  assert.deepEqual((await call('GET', '/practice', undefined, ann.token)).data.groups, []);
  assert.equal((await call('POST', '/practice/session', {}, ann.token)).status, 404);
  assert.equal((await check(e.fed1, ['B'], ann.token)).status, 404);
  assert.equal((await call('GET', '/practice')).status, 401);

  await publish(e.id, ann.token);
  const pool = await call('GET', '/practice', undefined, ann.token);
  assert.deepEqual(pool.data.groups, [
    { subject: '', topic: '', total: 1, missed: 0 }, { subject: 'History', topic: '', total: 1, missed: 0 },
    { subject: 'Polity', topic: 'Federalism', total: 2, missed: 0 }, { subject: 'Polity', topic: 'Parliament', total: 1, missed: 0 }
  ], 'the written question is left out');
  assert.deepEqual((await call('GET', '/practice', undefined, bob.token)).data.groups, [], 'only the owner');

  // A session gives the questions without their answers.
  const all = await call('POST', '/practice/session', { count: 10 }, ann.token);
  assert.equal(all.data.questions.length, 5);
  assert.ok(!all.raw.includes('Because.') && !all.raw.includes('"correct"'), all.raw);
  const fed = await call('POST', '/practice/session', { subject: 'Polity', topics: ['Federalism'], count: 10 }, ann.token);
  assert.deepEqual(fed.data.questions.map((x: any) => x.text).sort(), ['Fed 1', 'Fed 2']);
  assert.equal((await call('POST', '/practice/session', { subject: 'Polity', count: 10 }, ann.token)).data.questions.length, 3);
  assert.equal((await call('POST', '/practice/session', { subject: 'Polity', missedOnly: true }, ann.token)).status, 404);

  // Checking an answer gives the solution and counts it.
  const right = await check(e.fed1, ['B'], ann.token);
  assert.deepEqual(right.data, { state: 'right', correct: ['B'], also: [], explanation: 'Because.' });
  assert.equal((await check(e.fed2, ['A'], ann.token)).data.state, 'wrong');
  assert.equal((await check(e.parl, [], ann.token)).data.state, 'skipped');
  assert.equal((await check(e.plain, ['B', 'A'], ann.token)).data.state, 'right', 'several right answers, in any order');
  assert.equal((await check(e.fed1, ['A', 'B'], ann.token)).status, 400);
  assert.equal((await check(e.essay, [], ann.token)).status, 404, 'written questions are not practised');
  assert.equal((await check(e.fed1, ['B'], bob.token)).status, 404);
  assert.equal((await check('nope', ['B'], ann.token)).status, 404);

  const after = (await call('GET', '/practice', undefined, ann.token)).data.groups;
  assert.deepEqual(after.map((g: any) => g.missed), [0, 0, 1, 1]);
  const missed = await call('POST', '/practice/session', { subject: 'Polity', missedOnly: true }, ann.token);
  assert.deepEqual(missed.data.questions.map((x: any) => x.text).sort(), ['Fed 2', 'Parl']);
  // The one never tried comes before the ones already seen.
  const one = await call('POST', '/practice/session', { count: 10 }, ann.token);
  assert.equal(one.data.questions.length, 5);
});

test('revision: mistakes come back, right answers send them away, bookmarks', async () => {
  const cat = await signUp('cat'), dan = await signUp('dan');
  const e = await exam(cat.token);
  await publish(e.id, cat.token);

  // An exam attempt is counted once it is finished: one right, one wrong, the rest skipped.
  const attempt = (await call('POST', `/exams/${e.id}/attempts`, undefined, cat.token)).data.attemptId as string;
  await call('PUT', `/exams/attempts/${attempt}/answers/${e.fed1}`, { selected: ['B'] }, cat.token);
  await call('PUT', `/exams/attempts/${attempt}/answers/${e.fed2}`, { selected: ['C'] }, cat.token);
  assert.equal((await call('GET', '/practice/revision', undefined, cat.token)).data.mistakes.total, 0, 'not while it is being taken');
  await call('POST', `/exams/attempts/${attempt}/submit`, undefined, cat.token);

  let rev = (await call('GET', '/practice/revision', undefined, cat.token)).data;
  assert.deepEqual([rev.due.total, rev.mistakes.total, rev.bookmarks.total], [4, 4, 0]);
  const wrong = rev.due.questions.find((x: any) => x._id === e.fed2);
  assert.deepEqual([wrong.state, wrong.picked, wrong.wrong, wrong.subject, wrong.topic], ['wrong', ['C'], 1, 'Polity', 'Federalism']);
  assert.equal(rev.due.questions.find((x: any) => x._id === e.parl).state, 'skipped');
  // Reading again does not count the attempt twice.
  await call('GET', '/practice/revision', undefined, cat.token);
  assert.equal((await Record.findOne({ userId: cat.id, questionId: e.fed2 })).wrong, 1);
  assert.equal((await Attempt.findById(attempt)).noted, true);

  // Revising: a right answer sends it a day away, a wrong one brings it straight back.
  const due = await call('POST', '/practice/session', { from: 'due' }, cat.token);
  assert.equal(due.data.questions.length, 4);
  await check(e.fed2, ['B'], cat.token);
  rev = (await call('GET', '/practice/revision', undefined, cat.token)).data;
  assert.deepEqual([rev.due.total, rev.mistakes.total], [3, 4], 'still in revision, not due now');
  let record = await Record.findOne({ userId: cat.id, questionId: e.fed2 });
  assert.ok(record.dueAt.getTime() > Date.now() + 19 * 3_600_000 && record.dueAt.getTime() < Date.now() + 25 * 3_600_000);
  await check(e.fed2, ['A'], cat.token);
  record = await Record.findOne({ userId: cat.id, questionId: e.fed2 });
  assert.deepEqual([record.streak, record.wrong, record.dueAt.getTime() <= Date.now()], [0, 2, true]);
  // Five right answers in a row and it is learned.
  for (let i = 0; i < 5; i++) await check(e.fed2, ['B'], cat.token);
  record = await Record.findOne({ userId: cat.id, questionId: e.fed2 });
  assert.deepEqual([record.dueAt, record.right], [null, 6]);
  assert.equal((await call('GET', '/practice/revision', undefined, cat.token)).data.mistakes.total, 3);
  // A question never missed does not enter revision by being right.
  assert.equal((await Record.findOne({ userId: cat.id, questionId: e.fed1 })).dueAt, null);

  // Bookmarks: the owner's, shown in solutions, and a sitting of just them.
  assert.equal((await call('PUT', `/practice/bookmarks/${e.hist}`, { on: true }, cat.token)).data.bookmarked, true);
  assert.equal((await call('PUT', `/practice/bookmarks/${e.hist}`, { on: true }, dan.token)).status, 404);
  assert.equal((await call('PUT', `/practice/bookmarks/${e.essay}`, { on: true }, cat.token)).status, 404);
  rev = (await call('GET', '/practice/revision', undefined, cat.token)).data;
  assert.deepEqual(rev.bookmarks.questions.map((x: any) => x.text), ['Hist']);
  const solved = (await call('GET', `/exams/attempts/${attempt}/solutions`, undefined, cat.token)).data.questions;
  assert.deepEqual(solved.map((x: any) => x.bookmarked), [false, false, false, true, false, false]);
  assert.deepEqual((await call('POST', '/practice/session', { from: 'bookmarks' }, cat.token)).data.questions.map((x: any) => [x.text, x.bookmarked]), [['Hist', true]]);
  assert.deepEqual((await call('POST', '/practice/session', { questionId: e.fed1 }, cat.token)).data.questions.map((x: any) => x.text), ['Fed 1']);
  await call('PUT', `/practice/bookmarks/${e.hist}`, { on: false }, cat.token);
  assert.equal((await call('GET', '/practice/revision', undefined, cat.token)).data.bookmarks.total, 0);

  // Deleting the exam takes its records with it.
  assert.equal((await call('DELETE', `/exams/${e.id}`, undefined, cat.token)).status, 200);
  assert.equal(await Record.countDocuments({ userId: cat.id }), 0);
  assert.deepEqual((await call('GET', '/practice', undefined, cat.token)).data.groups, []);
});

test('progress: accuracy and topics; an institution exam counts only once its marks are out', async () => {
  const Institution = (await import('../models/Institution')).default;
  const Member = (await import('../models/InstitutionMember')).default;
  const eve = await signUp('eve');
  const empty = (await call('GET', '/practice/progress', undefined, eve.token)).data;
  assert.deepEqual(empty, { accuracy: null, attempts: 0, exams: 0, tried: 0, weak: [], strong: [] });

  const e = await exam(eve.token);
  await publish(e.id, eve.token);
  const attempt = (await call('POST', `/exams/${e.id}/attempts`, undefined, eve.token)).data.attemptId as string;
  for (const [id, pick] of [[e.fed1, 'B'], [e.fed2, 'A'], [e.parl, 'B'], [e.hist, 'B']]) {
    await call('PUT', `/exams/attempts/${attempt}/answers/${id}`, { selected: [pick] }, eve.token);
  }
  await call('POST', `/exams/attempts/${attempt}/submit`, undefined, eve.token);
  const p = (await call('GET', '/practice/progress', undefined, eve.token)).data;
  assert.deepEqual([p.accuracy, p.attempts, p.exams, p.tried], [75, 1, 1, 5], 'skipped ones are not in the accuracy');
  assert.deepEqual(p.weak, [{ subject: 'Polity', topic: 'Federalism', right: 1, total: 2, name: 'Federalism', percent: 50 }]);
  assert.deepEqual(p.strong.map((t: any) => [t.name, t.percent]).sort(), [['History', 100], ['Parliament', 100]]);
  // Practising the weak one right moves it.
  await check(e.fed2, ['B'], eve.token);
  assert.deepEqual((await call('GET', '/practice/progress', undefined, eve.token)).data.weak, []);

  // A teacher's institution exam whose marks are held back: the student's answers stay out of revision until release.
  const tom = await signUp('tom', 'teacher'), sue = await signUp('sue');
  const inst = await Institution.create({ name: 'Test Academy', institutionType: 'School', slug: 'test-academy', ownerId: tom.id, status: 'Active', studentJoinCode: 'SSSSS2', teacherJoinCode: 'TTTTT2' });
  await Member.create([
    { institutionId: inst._id, userId: tom.id, role: 'Owner', status: 'Active' },
    { institutionId: inst._id, userId: sue.id, role: 'Student', status: 'Active' }
  ]);
  const t = await exam(tom.token);
  const pub = await call('POST', `/exams/${t.id}/publish`, { audience: 'institution', institutionId: String(inst._id), results: 'manual' }, tom.token);
  assert.equal(pub.status, 200, pub.raw);
  const sat = await call('POST', `/exams/${t.id}/attempts`, undefined, sue.token);
  assert.equal(sat.status, 201, sat.raw);
  await call('PUT', `/exams/attempts/${sat.data.attemptId}/answers/${t.fed1}`, { selected: ['A'] }, sue.token);
  await call('POST', `/exams/attempts/${sat.data.attemptId}/submit`, undefined, sue.token);
  assert.equal((await call('GET', '/practice/revision', undefined, sue.token)).data.mistakes.total, 0);
  assert.deepEqual((await call('GET', '/practice', undefined, sue.token)).data.groups, []);
  assert.equal((await check(t.fed1, ['B'], sue.token)).status, 404);
  assert.equal((await call('POST', `/exams/${t.id}/release`, undefined, tom.token)).status, 200);
  assert.equal((await call('GET', '/practice/revision', undefined, sue.token)).data.mistakes.total, 5);
  assert.equal((await check(t.fed1, ['B'], sue.token)).data.state, 'right');
});
