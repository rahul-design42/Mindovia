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


let Attempt: any, Institution: any, Member: any;
const q = (sectionId: string, more: object = {}) => ({
  sectionId, type: 'SINGLE_CORRECT', text: 'Two plus two?', options: ['3', '4', '5', '6'], correct: ['B'], marks: 2, negativeMarks: 0.5, explanation: 'Because.', ...more
});
/** A draft with one section and three questions: single, multiple, written. Total 2 + 4 + 10 = 16 marks. */
const draft = async (token: string) => {
  const made = await call('POST', '/exams', { title: 'Mock 1' }, token);
  assert.equal(made.status, 201, made.raw);
  const id = made.data._id as string;
  const section = (await call('GET', `/exams/${id}/edit`, undefined, token)).data.sections[0]._id as string;
  const a = await call('POST', `/exams/${id}/questions`, q(section), token);
  const b = await call('POST', `/exams/${id}/questions`, q(section, { type: 'MULTIPLE_CORRECT', text: 'Even numbers?', options: ['1', '2', '4'], correct: ['C', 'B'], marks: 4, negativeMarks: 1 }), token);
  const c = await call('POST', `/exams/${id}/questions`, { sectionId: section, type: 'DESCRIPTIVE', text: 'Explain federalism.', marks: 10, modelAnswer: 'A model answer.' }, token);
  assert.deepEqual([a.status, b.status, c.status], [201, 201, 201], a.raw + b.raw + c.raw);
  return { id, section, single: a.data._id as string, multiple: b.data._id as string, written: c.data._id as string };
};
const answer = (attempt: string, question: string, body: object, token: string) => call('PUT', `/exams/attempts/${attempt}/answers/${question}`, body, token);

test('making an exam: owner only, checked input, counts kept', async () => {
  Attempt = (await import('../modules/exam/models/ExamAttempt')).default;
  Institution = (await import('../models/Institution')).default;
  Member = (await import('../models/InstitutionMember')).default;
  const owner = await signUp('ann'), other = await signUp('bob');
  const e = await draft(owner.token);

  const edit = await call('GET', `/exams/${e.id}/edit`, undefined, owner.token);
  assert.deepEqual([edit.data.totalQuestions, edit.data.totalMarks, edit.data.status], [3, 16, 'draft']);
  assert.deepEqual(edit.data.questions[1].correct, ['B', 'C']);
  assert.equal(edit.data.questions[1].options.length, 3);

  // Somebody else cannot read, change or delete it, and a made-up id is not a crash.
  for (const [m, p, body] of [['GET', `/exams/${e.id}/edit`], ['PATCH', `/exams/${e.id}`, { title: 'x' }], ['DELETE', `/exams/${e.id}`],
    ['POST', `/exams/${e.id}/questions`, q(e.section)], ['DELETE', `/exams/${e.id}/questions/${e.single}`], ['POST', `/exams/${e.id}/publish`, {}],
    ['GET', `/exams/${e.id}`], ['POST', `/exams/${e.id}/attempts`], ['GET', '/exams/not-an-id/edit'], ['GET', `/exams/${e.id}/submissions`]] as any[]) {
    assert.equal((await call(m, p, body, other.token)).status, 404, `${m} ${p}`);
  }
  assert.equal((await call('GET', `/exams/${e.id}/edit`)).status, 401);

  // Bad questions are refused.
  const bad = (more: object) => call('POST', `/exams/${e.id}/questions`, q(e.section, more), owner.token).then((r) => r.status);
  assert.deepEqual(await Promise.all([
    bad({ text: '  ' }), bad({ options: ['only one'] }), bad({ options: ['a', '', 'c'] }), bad({ correct: [] }), bad({ correct: ['A', 'B'] }),
    bad({ correct: ['Z'] }), bad({ marks: 0 }), bad({ marks: -3 }), bad({ negativeMarks: 5 }), bad({ sectionId: e.id }), bad({ options: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] })
  ]), Array(11).fill(400).map((x, i) => (i === 9 ? 404 : x)));
  assert.equal((await call('PATCH', `/exams/${e.id}`, { durationMinutes: 0 }, owner.token)).status, 400);
  assert.equal((await call('PATCH', `/exams/${e.id}`, { durationMinutes: 2 }, owner.token)).status, 200, 'short exams are allowed');

  // Any number of options from 2 to 8, and questions can be put in a new order within their section.
  const six = await call('POST', `/exams/${e.id}/questions`, q(e.section, { options: ['a', 'b', 'c', 'd', 'e', 'f'], correct: ['F'] }), owner.token);
  assert.deepEqual([six.status, six.data.options.length, six.data.correct], [201, 6, ['F']]);
  const ids = (await call('GET', `/exams/${e.id}/edit`, undefined, owner.token)).data.questions.map((x: any) => x._id);
  assert.equal((await call('PUT', `/exams/${e.id}/sections/${e.section}/questions/order`, { ids: ids.slice(1) }, owner.token)).status, 400);
  assert.equal((await call('PUT', `/exams/${e.id}/sections/${e.section}/questions/order`, { ids: [...ids].reverse() }, other.token)).status, 404);
  assert.equal((await call('PUT', `/exams/${e.id}/sections/${e.section}/questions/order`, { ids: [...ids].reverse() }, owner.token)).status, 200);
  assert.deepEqual((await call('GET', `/exams/${e.id}/edit`, undefined, owner.token)).data.questions.map((x: any) => x._id), [...ids].reverse());
  assert.equal((await call('PUT', `/exams/${e.id}/sections/${e.section}/questions/order`, { ids }, owner.token)).status, 200);
  assert.equal((await call('DELETE', `/exams/${e.id}/questions/${six.data._id}`, undefined, owner.token)).status, 200);
  assert.equal((await call('PATCH', `/exams/${e.id}`, { title: 'Mock one', durationMinutes: 30, ownerId: other.id, status: 'published' }, owner.token)).status, 200);

  // Sections: add, rename, reorder, and removing one takes its questions with it.
  const s2 = await call('POST', `/exams/${e.id}/sections`, { title: 'Part B' }, owner.token);
  await call('POST', `/exams/${e.id}/questions`, q(s2.data._id), owner.token);
  assert.equal((await call('PUT', `/exams/${e.id}/sections/order`, { ids: [s2.data._id] }, owner.token)).status, 400);
  assert.equal((await call('PUT', `/exams/${e.id}/sections/order`, { ids: [s2.data._id, e.section] }, owner.token)).status, 200);
  let now = (await call('GET', `/exams/${e.id}/edit`, undefined, owner.token)).data;
  assert.deepEqual([now.sections[0].title, now.questions[0].sectionId, now.totalQuestions, now.title, now.durationMinutes, now.status], ['Part B', s2.data._id, 4, 'Mock one', 30, 'draft']);
  assert.equal((await call('DELETE', `/exams/${e.id}/sections/${s2.data._id}`, undefined, owner.token)).status, 200);
  assert.equal((await call('DELETE', `/exams/${e.id}/sections/${e.section}`, undefined, owner.token)).status, 400);
  now = (await call('GET', `/exams/${e.id}/edit`, undefined, owner.token)).data;
  assert.deepEqual([now.totalQuestions, now.totalMarks], [3, 16]);

  const list = (await call('GET', '/exams/mine', undefined, owner.token)).data;
  assert.deepEqual([list.length, list[0].questions, list[0].status], [1, 3, 'draft']);
  assert.equal((await call('GET', '/exams/mine', undefined, other.token)).data.length, 0);
});

test('private practice: locked once published, timed, marked, repeatable', async () => {
  const s = await signUp('cat');
  const empty = await call('POST', '/exams', { title: 'Empty' }, s.token);
  assert.equal((await call('POST', `/exams/${empty.data._id}/publish`, { audience: 'me' }, s.token)).status, 400);
  const e = await draft(s.token);
  assert.equal((await call('POST', `/exams/${e.id}/attempts`, undefined, s.token)).status, 404, 'a draft cannot be taken');
  // Practice can be set to open later: until then it cannot be started.
  const later = await draft(s.token);
  assert.equal((await call('POST', `/exams/${later.id}/publish`, { audience: 'me', startAt: new Date(Date.now() - 5000).toISOString() }, s.token)).status, 400);
  assert.equal((await call('POST', `/exams/${later.id}/publish`, { audience: 'me', startAt: new Date(Date.now() + 3600_000).toISOString() }, s.token)).status, 200);
  const upcoming = (await call('GET', '/exams/mine', undefined, s.token)).data.find((x: any) => x._id === later.id);
  assert.deepEqual([upcoming.state, upcoming.attempts, upcoming.best, upcoming.latest], ['upcoming', 0, null, null]);
  assert.equal((await call('POST', `/exams/${later.id}/attempts`, undefined, s.token)).status, 400);
  assert.equal((await call('DELETE', `/exams/${later.id}`, undefined, s.token)).status, 200);

  assert.equal((await call('POST', `/exams/${e.id}/publish`, { audience: 'me' }, s.token)).status, 200);
  assert.equal((await call('PATCH', `/exams/${e.id}/questions/${e.single}`, q(e.section, { correct: ['A'] }), s.token)).status, 400, 'published is locked');
  assert.equal((await call('DELETE', `/exams/${e.id}/questions/${e.single}`, undefined, s.token)).status, 400);

  const info = (await call('GET', `/exams/${e.id}`, undefined, s.token)).data;
  assert.deepEqual([info.questions, info.marks, info.written, info.marksEach, info.blocked, info.personal], [3, 16, 1, null, '', true]);
  const started = await call('POST', `/exams/${e.id}/attempts`, undefined, s.token);
  assert.equal(started.status, 201, started.raw);
  const a = started.data.attemptId as string;
  assert.equal((await call('POST', `/exams/${e.id}/attempts`, undefined, s.token)).data.attemptId, a, 'starting again resumes');
  assert.equal((await call('POST', `/exams/${e.id}/unpublish`, undefined, s.token)).status, 400);

  // The paper never carries the answers.
  const paper = await call('GET', `/exams/attempts/${a}`, undefined, s.token);
  assert.equal(paper.data.questions.length, 3);
  for (const word of ['correct', 'explanation', 'modelAnswer', 'Because.', 'A model answer.']) assert.ok(!paper.raw.includes(word), `paper leaks ${word}`);
  assert.equal((await call('GET', `/exams/attempts/${a}/solutions`, undefined, s.token)).status, 400, 'no solutions while it runs');
  assert.equal((await call('GET', `/exams/attempts/${a}/result`, undefined, s.token)).status, 400);

  // Answers: checked, saved, changeable.
  assert.equal((await answer(a, e.single, { selected: ['A', 'B'] }, s.token)).status, 400);
  assert.equal((await answer(a, e.single, { selected: ['A'] }, s.token)).status, 200);
  assert.equal((await answer(a, e.single, { selected: ['B'], flagged: true }, s.token)).status, 200);
  assert.equal((await answer(a, e.multiple, { selected: ['C', 'Z', 'B'] }, s.token)).status, 200);
  assert.equal((await answer(a, e.written, { text: 'My essay.' }, s.token)).status, 200);
  assert.equal((await answer(a, e.id, { selected: ['A'] }, s.token)).status, 404);
  const saved = (await call('GET', `/exams/attempts/${a}`, undefined, s.token)).data.answers;
  assert.deepEqual(saved.find((x: any) => x.questionId === e.single), { questionId: e.single, selected: ['B'], text: '', flagged: true, rev: 0 });
  assert.deepEqual(saved.find((x: any) => x.questionId === e.multiple).selected, ['B', 'C']);

  const other = await signUp('dan');
  for (const [m, p] of [['GET', `/exams/attempts/${a}`], ['POST', `/exams/attempts/${a}/submit`], ['GET', `/exams/attempts/${a}/result`], ['GET', `/exams/attempts/${a}/solutions`], ['GET', `/exams/attempts/${a}/evaluation`]]) {
    assert.equal((await call(m, p, undefined, other.token)).status, 404, `${m} ${p}`);
  }
  assert.equal((await answer(a, e.single, { selected: ['A'] }, other.token)).status, 404);

  assert.equal((await call('POST', `/exams/attempts/${a}/submit`, undefined, s.token)).status, 200);
  assert.equal((await call('POST', `/exams/attempts/${a}/submit`, undefined, s.token)).status, 200, 'submitting twice is harmless');
  assert.equal((await answer(a, e.single, { selected: ['A'] }, s.token)).status, 409, 'nothing is saved after submitting');
  assert.equal((await call('GET', `/exams/attempts/${a}`, undefined, s.token)).data.submitted, true);

  // 2 + 4 right, the essay still to mark.
  let r = (await call('GET', `/exams/attempts/${a}/result`, undefined, s.token)).data;
  assert.deepEqual([r.score, r.max, r.right, r.wrong, r.skipped, r.pending, r.number, r.canMark, r.canRetry, r.hidden], [6, 16, 2, 0, 0, 1, 1, true, true, false]);
  assert.deepEqual(r.bySection, [{ title: 'Section 1', right: 2, total: 3, score: 6, max: 16 }]);
  const sol = (await call('GET', `/exams/attempts/${a}/solutions`, undefined, s.token)).data.questions;
  assert.deepEqual(sol.map((x: any) => [x.state, x.awarded]), [['right', 2], ['right', 4], ['pending', null]]);
  assert.deepEqual([sol[0].correct, sol[0].explanation, sol[2].modelAnswer, sol[2].answer], [['B'], 'Because.', 'A model answer.', 'My essay.']);

  // In private practice the person marks their own essay.
  const ev = (await call('GET', `/exams/attempts/${a}/evaluation`, undefined, s.token)).data;
  assert.deepEqual([ev.answers.length, ev.answers[0].max, ev.own], [1, 10, true]);
  assert.equal((await call('PUT', `/exams/attempts/${a}/evaluation/${e.written}`, { marks: 11 }, s.token)).status, 400);
  assert.equal((await call('PUT', `/exams/attempts/${a}/evaluation/${e.single}`, { marks: 1 }, s.token)).status, 404);
  assert.equal((await call('PUT', `/exams/attempts/${a}/evaluation/${e.written}`, { marks: 7.5, feedback: 'Fine' }, s.token)).status, 200);
  r = (await call('GET', `/exams/attempts/${a}/result`, undefined, s.token)).data;
  assert.deepEqual([r.score, r.pending, r.canMark], [13.5, 0, false]);

  // Second attempt: wrong answers cost marks, skipped cost nothing, and it compares with the first.
  const b = (await call('POST', `/exams/${e.id}/attempts`, undefined, s.token)).data.attemptId as string;
  assert.notEqual(a, b);
  await answer(b, e.single, { selected: ['A'] }, s.token);
  await answer(b, e.multiple, { selected: ['B'] }, s.token);
  await call('POST', `/exams/attempts/${b}/submit`, undefined, s.token);
  r = (await call('GET', `/exams/attempts/${b}/result`, undefined, s.token)).data;
  assert.deepEqual([r.score, r.right, r.wrong, r.skipped, r.pending, r.number, r.attempts, r.previous, r.best], [-1.5, 0, 2, 1, 0, 2, 2, 13.5, false]);
  const hist = (await call('GET', `/exams/${e.id}/attempts`, undefined, s.token)).data;
  assert.deepEqual(hist.attempts.map((x: any) => [x.number, x.score, x.best]), [[2, -1.5, false], [1, 13.5, true]]);
  assert.equal((await call('GET', '/exams/attempts', undefined, s.token)).data.attempts.length, 2);
  assert.equal((await call('GET', '/exams/mine', undefined, s.token)).data.find((x: any) => x._id === e.id).attempts, 2);

  // When the time runs out the attempt closes by itself and late answers are refused.
  const c = (await call('POST', `/exams/${e.id}/attempts`, undefined, s.token)).data.attemptId as string;
  await answer(c, e.single, { selected: ['B'] }, s.token);
  await Attempt.updateOne({ _id: c }, { scheduledEndTime: new Date(Date.now() - 60_000) });
  assert.equal((await answer(c, e.multiple, { selected: ['B', 'C'] }, s.token)).status, 409);
  r = (await call('GET', `/exams/attempts/${c}/result`, undefined, s.token)).data;
  assert.deepEqual([r.score, r.right, r.skipped], [2, 1, 2]);

  // A copy is a new private draft; deleting the exam removes its attempts.
  const copy = await call('POST', `/exams/${e.id}/copy`, undefined, s.token);
  const copied = (await call('GET', `/exams/${copy.data._id}/edit`, undefined, s.token)).data;
  assert.deepEqual([copied.status, copied.totalQuestions, copied.totalMarks, copied.title, copied.attempts], ['draft', 3, 16, 'Mock 1 (copy)', 0]);
  assert.equal((await call('DELETE', `/exams/${e.id}`, undefined, s.token)).status, 200);
  assert.equal((await call('GET', `/exams/attempts/${a}/result`, undefined, s.token)).status, 404);
  assert.equal((await call('GET', '/exams/attempts', undefined, s.token)).data.attempts.length, 0);
});

test('an exam for an institution: members only, one attempt, teacher marks and releases', async () => {
  const teacher = await signUp('eve', 'teacher'), stu = await signUp('fay'), stu2 = await signUp('gus'), outsider = await signUp('hal'), stuTeacher = await signUp('ian');
  const place = await Institution.create({ name: 'Test School', institutionType: 'School', slug: 'test-school', ownerId: teacher.id, status: 'Active', studentJoinCode: 'SSSSS1', teacherJoinCode: 'TTTTT1' });
  await Member.create([
    { institutionId: place._id, userId: teacher.id, role: 'Owner', status: 'Active' }, { institutionId: place._id, userId: stu.id, role: 'Student', status: 'Active' },
    { institutionId: place._id, userId: stu2.id, role: 'Student', status: 'Active' }, { institutionId: place._id, userId: stuTeacher.id, role: 'Teacher', status: 'Active' }
  ]);
  const pid = String(place._id);

  assert.deepEqual((await call('GET', '/exams/audiences', undefined, teacher.token)).data.map((x: any) => [x.name, x.students]), [['Test School', 2]]);
  assert.deepEqual((await call('GET', '/exams/audiences', undefined, stu.token)).data, []);
  // A student cannot publish to the institution; nor can anyone to one they do not teach at.
  const sneaky = await draft(stu.token);
  assert.equal((await call('POST', `/exams/${sneaky.id}/publish`, { audience: 'institution', institutionId: pid }, stu.token)).status, 403);
  const foreign = await draft(outsider.token);
  assert.equal((await call('POST', `/exams/${foreign.id}/publish`, { audience: 'institution', institutionId: pid }, outsider.token)).status, 403);

  const e = await draft(teacher.token);
  const soon = new Date(Date.now() + 3600_000).toISOString();
  assert.equal((await call('POST', `/exams/${e.id}/publish`, { audience: 'institution', institutionId: pid, startAt: soon, openMinutes: 10 }, teacher.token)).status, 400, 'open for less than the exam takes');
  assert.equal((await call('POST', `/exams/${e.id}/publish`, { audience: 'institution', institutionId: pid, startAt: soon, openMinutes: 120, showResults: false }, teacher.token)).status, 200);

  // Until it opens only the people who run it see it. Outsiders never do.
  assert.equal((await call('GET', `/exams/space/${pid}`, undefined, outsider.token)).status, 403);
  assert.deepEqual((await call('GET', `/exams/space/${pid}`, undefined, stu.token)).data, []);
  const forTeacher = (await call('GET', `/exams/space/${pid}`, undefined, teacher.token)).data;
  assert.deepEqual([forTeacher.length, forTeacher[0].state, forTeacher[0].staff], [1, 'upcoming', true]);
  assert.equal((await call('GET', `/exams/${e.id}`, undefined, outsider.token)).status, 404);
  assert.equal((await call('GET', `/exams/${e.id}`, undefined, stu.token)).status, 404);
  assert.equal((await call('GET', `/exams/${e.id}`, undefined, teacher.token)).data.blocked, 'This exam has not opened yet.');
  assert.equal((await call('POST', `/exams/${e.id}/attempts`, undefined, stu.token)).status, 404);
  assert.equal((await call('GET', `/exams/${e.id}/edit`, undefined, stu.token)).status, 404, 'students never get the answers');

  // It opens. The window closes in 20 minutes, so the 60-minute exam is cut short.
  const Exam = (await import('../modules/exam/models/Exam')).default;
  await Exam.updateOne({ _id: e.id }, { 'publishSettings.startAt': new Date(Date.now() - 60_000), 'publishSettings.endAt': new Date(Date.now() + 20 * 60_000) });
  const listed = (await call('GET', `/exams/space/${pid}`, undefined, stu.token)).data;
  assert.deepEqual([listed.length, listed[0].state, listed[0].staff, listed[0].mine], [1, 'open', false, 'none']);
  const a = (await call('POST', `/exams/${e.id}/attempts`, undefined, stu.token)).data.attemptId as string;
  const paper = (await call('GET', `/exams/attempts/${a}`, undefined, stu.token)).data;
  const left = (new Date(paper.endsAt).getTime() - new Date(paper.now).getTime()) / 60_000;
  assert.ok(left > 19 && left <= 20, `time left ${left}`);
  await answer(a, e.single, { selected: ['B'] }, stu.token);
  await answer(a, e.multiple, { selected: ['A'] }, stu.token);
  await answer(a, e.written, { text: 'Federalism divides power.' }, stu.token);
  assert.equal((await call('POST', `/exams/attempts/${a}/events`, { type: 'left_screen' }, stu.token)).status, 200);
  assert.equal((await call('POST', `/exams/attempts/${a}/events`, { type: 'anything' }, stu.token)).status, 400);
  assert.equal((await call('GET', `/exams/attempts/${a}/evaluation`, undefined, teacher.token)).status, 400, 'not while it is being taken');
  await call('POST', `/exams/attempts/${a}/submit`, undefined, stu.token);
  assert.equal((await call('POST', `/exams/${e.id}/attempts`, undefined, stu.token)).status, 400, 'one attempt each');
  assert.equal((await call('GET', `/exams/${e.id}`, undefined, stu.token)).data.blocked, 'You have already taken this exam.');

  // Results are held back: the student sees nothing yet, and cannot mark their own essay.
  assert.deepEqual((await call('GET', `/exams/attempts/${a}/result`, undefined, stu.token)).data.hidden, true);
  assert.equal((await call('GET', `/exams/attempts/${a}/solutions`, undefined, stu.token)).status, 403);
  assert.equal((await call('GET', `/exams/attempts/${a}/evaluation`, undefined, stu.token)).status, 404);
  assert.equal((await call('PUT', `/exams/attempts/${a}/evaluation/${e.written}`, { marks: 10 }, stu.token)).status, 404);
  assert.equal((await call('GET', '/exams/attempts', undefined, stu.token)).data.attempts[0].score, undefined);
  for (const who of [stu2, outsider, stuTeacher]) {
    assert.equal((await call('GET', `/exams/attempts/${a}/result`, undefined, who.token)).status, 404);
    assert.equal((await call('GET', `/exams/${e.id}/submissions`, undefined, who.token)).status, 404);
    assert.equal((await call('POST', `/exams/${e.id}/release`, undefined, who.token)).status, 404);
  }

  // The teacher sees who submitted, who has not, and marks the essay.
  let sub = (await call('GET', `/exams/${e.id}/submissions`, undefined, teacher.token)).data;
  assert.deepEqual([sub.students, sub.toEvaluate.length, sub.done.length, sub.missing.map((m: any) => m.name), sub.toEvaluate[0].leftScreen, sub.resultsReleased],
    [2, 1, 0, ['gus'], 1, false]);
  assert.ok(!JSON.stringify(sub).includes('@'), 'no emails in submissions');
  assert.equal((await call('GET', `/exams/attempts/${a}/result`, undefined, teacher.token)).data.score, 1, '2 for the first, minus 1 for the second');
  const ev = (await call('GET', `/exams/attempts/${a}/evaluation`, undefined, teacher.token)).data;
  assert.deepEqual([ev.name, ev.answers[0].answer, ev.own], ['fay', 'Federalism divides power.', false]);
  assert.equal((await call('PUT', `/exams/attempts/${a}/evaluation/${e.written}`, { marks: 6, feedback: 'Add examples' }, teacher.token)).status, 200);
  sub = (await call('GET', `/exams/${e.id}/submissions`, undefined, teacher.token)).data;
  assert.deepEqual([sub.toEvaluate.length, sub.done.length, sub.done[0].score], [0, 1, 7]);
  assert.equal((await call('GET', `/exams/attempts/${a}/result`, undefined, stu.token)).data.hidden, true, 'still held back');

  assert.equal((await call('POST', `/exams/${e.id}/release`, undefined, teacher.token)).status, 200);
  const r = (await call('GET', `/exams/attempts/${a}/result`, undefined, stu.token)).data;
  assert.deepEqual([r.hidden, r.score, r.right, r.wrong, r.pending, r.canRetry, r.canMark], [false, 7, 1, 1, 0, false, false]);
  assert.deepEqual([r.answersOpen, !!r.answersAt], [false, true], 'the marks are out, the right answers are not: others can still take it');
  assert.equal((await call('GET', `/exams/attempts/${a}/solutions`, undefined, stu.token)).status, 403);
  const sol = (await call('GET', `/exams/attempts/${a}/solutions`, undefined, teacher.token)).data.questions;
  assert.deepEqual([sol[2].awarded, sol[2].feedback, sol[1].state, sol[1].awarded], [6, 'Add examples', 'wrong', -1]);

  // The second student never submits: when time is up the teacher's list closes it for them.
  const b = (await call('POST', `/exams/${e.id}/attempts`, undefined, stu2.token)).data.attemptId as string;
  await answer(b, e.single, { selected: ['B'] }, stu2.token);
  await Attempt.updateOne({ _id: b }, { scheduledEndTime: new Date(Date.now() - 1000) });
  sub = (await call('GET', `/exams/${e.id}/submissions`, undefined, teacher.token)).data;
  assert.deepEqual([sub.done.length, sub.missing.length, sub.running], [2, 0, []]);
  assert.equal((await call('DELETE', `/exams/${e.id}`, undefined, teacher.token)).status, 400, 'taken by students, so kept');
  assert.equal((await call('POST', `/exams/${e.id}/unpublish`, undefined, teacher.token)).status, 400);

  // After it closes nobody new can start.
  await Exam.updateOne({ _id: e.id }, { 'publishSettings.endAt': new Date(Date.now() - 1000) });
  assert.equal((await call('POST', `/exams/${e.id}/attempts`, undefined, stuTeacher.token)).status, 400);
  assert.equal((await call('GET', `/exams/space/${pid}`, undefined, stu.token)).data[0].state, 'closed');

  // Results at a set time: hidden from the student until then, shown from then on without anyone releasing them.
  const timed = await draft(teacher.token);
  const at = (ms: number) => new Date(Date.now() + ms).toISOString();
  const publish = (body: object) => call('POST', `/exams/${timed.id}/publish`, { audience: 'institution', institutionId: pid, ...body }, teacher.token);
  assert.equal((await publish({ results: 'at' })).status, 400, 'needs a time');
  assert.equal((await publish({ results: 'at', resultsAt: at(-5000) })).status, 400);
  assert.equal((await publish({ results: 'at', resultsAt: at(3600_000), leaveLimit: 99 })).status, 400);
  assert.equal((await publish({ results: 'at', resultsAt: at(3600_000), leaveLimit: 2 })).status, 200);
  assert.equal((await call('GET', `/exams/${timed.id}`, undefined, stu.token)).data.leaveLimit, 2);
  const t = (await call('POST', `/exams/${timed.id}/attempts`, undefined, stu.token)).data.attemptId as string;
  await answer(t, timed.single, { selected: ['B'] }, stu.token);
  // Leaving the exam screen: the first time is counted, the second ends the exam with what was answered.
  const leave = () => call('POST', `/exams/attempts/${t}/events`, { type: 'left_screen' }, stu.token);
  assert.deepEqual((await leave()).data, { left: 1, limit: 2, ended: false });
  const seen = (await call('GET', `/exams/attempts/${t}`, undefined, stu.token)).data;
  assert.deepEqual([seen.watched, seen.left, seen.leaveLimit], [true, 1, 2]);
  assert.deepEqual((await leave()).data, { left: 2, limit: 2, ended: true });
  assert.equal((await answer(t, timed.multiple, { selected: ['B', 'C'] }, stu.token)).status, 409, 'closed');
  assert.equal((await leave()).status, 409);
  const closed = (await call('GET', `/exams/${timed.id}/submissions`, undefined, teacher.token)).data.done[0];
  assert.deepEqual([closed.leftScreen, closed.endedForLeaving, closed.score], [2, true, 2]);
  assert.equal((await call('GET', `/exams/attempts/${t}/result`, undefined, stu.token)).data.hidden, true);
  assert.equal((await call('GET', `/exams/${timed.id}/submissions`, undefined, teacher.token)).data.resultsReleased, false);
  await Exam.updateOne({ _id: timed.id }, { 'publishSettings.resultsAt': new Date(Date.now() - 1000) });
  assert.deepEqual([(await call('GET', `/exams/attempts/${t}/result`, undefined, stu.token)).data.score, (await call('GET', `/exams/attempts/${t}/solutions`, undefined, stu.token)).status], [2, 403], 'the second student has not taken it yet');
  assert.equal((await call('GET', '/exams/attempts', undefined, stu.token)).data.attempts.find((x: any) => x.attemptId === t).score, 2);
  assert.equal((await call('GET', `/exams/${timed.id}/submissions`, undefined, teacher.token)).data.resultsReleased, true);
});
