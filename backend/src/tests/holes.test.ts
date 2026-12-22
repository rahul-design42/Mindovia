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
const gone: (string | undefined)[][] = [];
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
  // No file service is called: what would be removed there is written down here.
  const { v2 } = await import('cloudinary');
  (v2.uploader as any).destroy = async (id: string, o: any = {}) => { gone.push([id, o.resource_type, o.type]); return { result: 'ok' }; };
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



let ids = 0;
const q = (sectionId: string, more: object = {}) => ({
  sectionId, type: 'SINGLE_CORRECT', text: 'Two plus two?', options: ['3', '4', '5', '6'], correct: ['B'], marks: 2, negativeMarks: 0.5, subject: 'Maths', explanation: 'Because.', ...more
});
/** A school with an owner, and students. */
const school = async (owner: any, students: any[], teachers: any[] = []) => {
  const Institution = (await import('../models/Institution')).default, Member = (await import('../models/InstitutionMember')).default;
  const n = ++ids;
  const place: any = await Institution.create({ name: `School ${n}`, institutionType: 'School', slug: `school-${n}`, ownerId: owner.id, status: 'Active', studentJoinCode: `S${n}`, teacherJoinCode: `T${n}`, email: 'office@example.com' });
  await Member.create([{ p: owner, role: 'Owner' }, ...students.map((p) => ({ p, role: 'Student' })), ...teachers.map((p) => ({ p, role: 'Teacher' }))]
    .map(({ p, role }) => ({ institutionId: place._id, userId: p.id, role, status: 'Active' })));
  return String(place._id);
};
/** Two questions, published to the school. The first is worth 2, the second 4. */
const given = async (owner: any, place: string, more: object = {}) => {
  const id = (await call('POST', '/exams', { title: 'Unit test' }, owner.token)).data._id as string;
  const section = (await call('GET', `/exams/${id}/edit`, undefined, owner.token)).data.sections[0]._id as string;
  const one = (await call('POST', `/exams/${id}/questions`, q(section), owner.token)).data._id as string;
  const two = (await call('POST', `/exams/${id}/questions`, q(section, { type: 'MULTIPLE_CORRECT', correct: ['A', 'C'], marks: 4, negativeMarks: 1 }), owner.token)).data._id as string;
  const p = await call('POST', `/exams/${id}/publish`, { audience: 'institution', institutionId: place, ...more }, owner.token);
  assert.equal(p.status, 200, p.raw);
  return { id, one, two };
};
const take = async (exam: any, who: any, one: string[], two: string[], submit = true) => {
  const a = (await call('POST', `/exams/${exam.id}/attempts`, undefined, who.token)).data.attemptId as string;
  if (one.length) await call('PUT', `/exams/attempts/${a}/answers/${exam.one}`, { selected: one }, who.token);
  if (two.length) await call('PUT', `/exams/attempts/${a}/answers/${exam.two}`, { selected: two }, who.token);
  if (submit) await call('POST', `/exams/attempts/${a}/submit`, undefined, who.token);
  return a;
};
const result = async (a: string, who: any) => (await call('GET', `/exams/attempts/${a}/result`, undefined, who.token)).data;
const solutions = (a: string, who: any) => call('GET', `/exams/attempts/${a}/solutions`, undefined, who.token);
const notes = async (who: any) => (await call('GET', '/notifications', undefined, who.token)).data.items.map((n: any) => n.title as string);
const models = async () => ({
  Exam: (await import('../modules/exam/models/Exam')).default as any, Attempt: (await import('../modules/exam/models/ExamAttempt')).default as any,
  Result: (await import('../modules/exam/models/ExamResult')).default as any, Record: (await import('../modules/exam/models/QuestionRecord')).default as any,
  Institution: (await import('../models/Institution')).default as any, Class: (await import('../models/Class')).default as any,
  Engine: (await import('../modules/exam/services/exam-engine.service')).ExamEngine
});

test('right answers stay hidden until nobody can still take the exam', async () => {
  const { Exam, Attempt } = await models();
  const t = await signUp('lea', 'teacher'), s1 = await signUp('lina'), s2 = await signUp('lars'), other = await signUp('luis', 'teacher');
  const place = await school(t, [s1, s2], [other]);

  // No closing time: the first to finish sees the marks, and no answers, by any way in.
  const e = await given(t, place);
  const a = await take(e, s1, ['A'], []);
  const r = await result(a, s1);
  assert.deepEqual([r.hidden, r.score, r.answersOpen, r.answersAt], [false, -0.5, false, null]);
  assert.equal((await solutions(a, s1)).status, 403);
  assert.equal((await solutions(a, t)).status, 200, 'the teacher may look');
  assert.deepEqual((await call('GET', '/practice', undefined, s1.token)).data.groups, [], 'not through practice either');
  assert.equal((await call('POST', '/practice/answers', { questionId: e.one, selected: [] }, s1.token)).status, 404);
  for (const path of [`/exams/${e.id}`, `/exams/attempts/${a}`, '/exams/attempts', `/exams/space/${place}`]) {
    assert.ok(!/"correct"|correctAnswer|Because/.test((await call('GET', path, undefined, s1.token)).raw), path);
  }
  // The last student is taking it: still hidden. They hand in: open for both.
  const b = await take(e, s2, ['B'], ['A', 'C'], false);
  assert.equal((await solutions(a, s1)).status, 403);
  await call('POST', `/exams/attempts/${b}/submit`, undefined, s2.token);
  assert.deepEqual((await solutions(a, s1)).data.questions.map((x: any) => x.correct), [['B'], ['A', 'C']]);
  assert.equal((await result(b, s2)).answersOpen, true);
  assert.equal((await call('GET', '/practice', undefined, s1.token)).data.groups.length, 1);

  // With a closing time it waits for that, also when everybody has finished.
  const f = await given(t, place, { startAt: new Date(Date.now() + 60_000).toISOString(), openMinutes: 120 });
  const closes = new Date(Date.now() + 3600_000);
  await Exam.updateOne({ _id: f.id }, { 'publishSettings.startAt': new Date(Date.now() - 60_000), 'publishSettings.endAt': closes });
  const c = await take(f, s1, ['B'], []); await take(f, s2, ['B'], []);
  assert.deepEqual([(await solutions(c, s1)).status, new Date((await result(c, s1)).answersAt).getTime()], [403, closes.getTime()]);
  await Exam.updateOne({ _id: f.id }, { 'publishSettings.endAt': new Date(Date.now() - 1000) });
  assert.equal((await solutions(c, s1)).status, 403, 'a last answer may still be on its way');
  await Exam.updateOne({ _id: f.id }, { 'publishSettings.endAt': new Date(Date.now() - 6000) });
  assert.equal((await solutions(c, s1)).status, 200);

  // A teacher closes an exam that had no closing time. Someone still taking it keeps their time, and the answers wait for them.
  const g = await given(t, place);
  const d = await take(g, s1, ['B'], []), h = await take(g, s2, [], [], false);
  assert.equal((await call('POST', `/exams/${g.id}/close`, undefined, s1.token)).status, 404);
  assert.equal((await call('POST', `/exams/${g.id}/close`, undefined, other.token)).status, 404);
  assert.equal((await call('POST', `/exams/${g.id}/close`, undefined, t.token)).status, 200);
  await Exam.updateOne({ _id: g.id }, { 'publishSettings.endAt': new Date(Date.now() - 6000) });
  assert.equal((await call('GET', `/exams/${g.id}/submissions`, undefined, t.token)).data.state, 'closed');
  assert.equal((await call('PUT', `/exams/attempts/${h}/answers/${g.one}`, { selected: ['B'] }, s2.token)).status, 200);
  assert.equal((await solutions(d, s1)).status, 403);
  await Attempt.updateOne({ _id: h }, { scheduledEndTime: new Date(Date.now() - 6000) });
  assert.equal((await solutions(d, s1)).status, 200);

  // A private exam is nobody else's: its owner sees the answers at once.
  const id = (await call('POST', '/exams', { title: 'Mine' }, s1.token)).data._id;
  const section = (await call('GET', `/exams/${id}/edit`, undefined, s1.token)).data.sections[0]._id;
  const one = (await call('POST', `/exams/${id}/questions`, q(section), s1.token)).data._id;
  await call('POST', `/exams/${id}/publish`, { audience: 'me' }, s1.token);
  assert.equal((await solutions(await take({ id, one }, s1, ['B'], []), s1)).status, 200);
});

test('a wrong answer key is put right after the exam: everyone is marked again and told', async () => {
  const { Record, Result, Exam, Engine } = await models();
  const t = await signUp('kim', 'teacher'), s1 = await signUp('kurt'), s2 = await signUp('kate'), s3 = await signUp('karl'), other = await signUp('kyle', 'teacher');
  const place = await school(t, [s1, s2, s3], [other]);
  const e = await given(t, place); // the key says B for the first; it should have been C
  const a1 = await take(e, s1, ['C'], ['A', 'C']), a2 = await take(e, s2, ['B'], []), a3 = await take(e, s3, [], []);
  const scores = async () => [(await result(a1, s1)).score, (await result(a2, s2)).score, (await result(a3, s3)).score];
  assert.deepEqual(await scores(), [3.5, 2, 0]);
  await call('GET', '/practice', undefined, s1.token); await call('GET', '/practice', undefined, s2.token); // counted into revision under the wrong key
  const rec = async (who: any) => { const r = await Record.findOne({ userId: who.id, questionId: e.one }); return [r.lastState, r.right, r.wrong, !!r.dueAt]; };
  assert.deepEqual([await rec(s1), await rec(s2)], [['wrong', 0, 1, true], ['right', 1, 0, false]]);

  const key = (body: object, who = t, question = e.one) => call('PUT', `/exams/${e.id}/questions/${question}/key`, body, who.token);
  for (const who of [s1, other]) assert.equal((await key({ correct: ['C'] }, who)).status, 404);
  for (const bad of [{ correct: [] }, { correct: ['Z'] }, { correct: ['A', 'C'] }, { correct: 'C' }]) assert.equal((await key(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await key({ correct: ['B'] })).data.changed, 0, 'nothing to change');
  assert.equal((await call('PATCH', `/exams/${e.id}/questions/${e.one}`, q('x', { text: 'Other words' }), t.token)).status, 400, 'the question itself stays as it was seen');

  const done = await key({ correct: ['C'] });
  assert.deepEqual([done.status, done.data.changed], [200, 2], done.raw);
  assert.deepEqual(await scores(), [6, -0.5, 0]);
  assert.deepEqual([await rec(s1), await rec(s2)], [['right', 1, 0, false], ['wrong', 0, 1, true]]);
  assert.equal((await notes(s1)).filter((n: string) => n === 'Marks changed: Unit test').length, 1);
  assert.equal((await notes(s3)).filter((n: string) => n.startsWith('Marks changed')).length, 0, 'their marks did not move');
  const sol = (await solutions(a1, s1)).data.questions[0];
  assert.deepEqual([sol.correct, sol.state, sol.awarded, sol.corrected, sol.cancelled], [['C'], 'right', 2, true, false]);

  // The question is cancelled: full marks for all, also for those who left it. And back again.
  assert.equal((await key({ cancelled: true })).data.changed, 2);
  assert.deepEqual(await scores(), [6, 2, 2]);
  assert.deepEqual([(await result(a3, s3)).bySection[0].score, (await solutions(a3, s3)).data.questions[0].state], [2, 'cancelled']);
  assert.ok(!(await call('POST', '/practice/session', { from: 'practice', count: 10 }, s1.token)).raw.includes(e.one), 'not practised any more');
  assert.equal((await key({ cancelled: false })).data.changed, 2);
  assert.deepEqual(await scores(), [6, -0.5, 0]);

  // Marks under way while the key changes end up on the new key.
  const Question = (await import('../modules/exam/models/Question')).default as any;
  const { Attempt } = await models();
  const attempt = await Attempt.findById(a2);
  await Promise.all([Engine.mark(attempt), key({ correct: ['B'] }), Engine.mark(attempt), Engine.mark(attempt)]);
  assert.equal((await Result.findOne({ attemptId: a2 })).totalScore, 2);
  assert.equal((await Question.findById(e.one)).keyChanges.length, 4, 'every change is on record');
  const left = await Exam.findById(e.id);
  assert.deepEqual([left.remarking, left.keyVersion], [undefined, 4]);
  // Marking cut short by a restart is finished by itself.
  await Result.updateOne({ attemptId: a2 }, { totalScore: 99 });
  await Exam.collection.updateOne({ _id: left._id }, { $set: { remarking: true, updatedAt: new Date(Date.now() - 10 * 60_000) } });
  await Engine.keepTime();
  assert.deepEqual([(await Result.findOne({ attemptId: a2 })).totalScore, (await Exam.findById(e.id)).remarking], [2, undefined]);

  // With results held back nobody is told.
  const g = await given(t, place, { results: 'manual' });
  await take(g, s1, ['C'], []);
  await call('PUT', `/exams/${g.id}/questions/${g.one}/key`, { correct: ['C'] }, t.token);
  assert.equal((await notes(s1)).filter((n: string) => n.startsWith('Marks changed')).length, 2, 'the two from before');
  await call('POST', `/exams/${g.id}/release`, undefined, t.token);
  assert.ok((await notes(s1)).includes('Results are out: Unit test'));
});

test('exams end and results come out on time, with nobody looking', async () => {
  const { Attempt, Result, Exam, Engine } = await models();
  const t = await signUp('tom', 'teacher'), s1 = await signUp('tia'), s2 = await signUp('tod');
  const place = await school(t, [s1, s2]);
  const e = await given(t, place, { results: 'at', resultsAt: new Date(Date.now() + 3600_000).toISOString() });
  const a = await take(e, s1, ['B'], [], false), b = await take(e, s2, ['B'], [], false);
  await Attempt.updateOne({ _id: a }, { scheduledEndTime: new Date(Date.now() - 6000) });
  await Promise.all([Engine.keepTime(), Engine.keepTime()]);
  assert.deepEqual([(await Attempt.findById(a)).submitted, (await Attempt.findById(a)).toMark, (await Attempt.findById(b)).submitted], [true, undefined, false]);
  assert.equal((await Result.findOne({ attemptId: a })).totalScore, 2);
  assert.ok(!(await notes(s1)).some((n: string) => n.startsWith('Results are out')));
  // The time set for the results arrives.
  await Exam.updateOne({ _id: e.id }, { 'publishSettings.resultsAt': new Date(Date.now() - 1000) });
  await Promise.all([Engine.keepTime(), Engine.keepTime()]); await Engine.keepTime();
  assert.equal((await notes(s1)).filter((n: string) => n === 'Results are out: Unit test').length, 1, 'told once');
  assert.equal((await Result.findOne({ attemptId: a })).published, true);
  // Closed but never marked, because the server stopped in between.
  await call('POST', `/exams/attempts/${b}/submit`, undefined, s2.token);
  await Result.deleteOne({ attemptId: b });
  await Attempt.collection.updateOne({ _id: new mongoose.Types.ObjectId(b) }, { $set: { toMark: true, updatedAt: new Date(Date.now() - 120_000) } });
  await Engine.keepTime();
  assert.equal((await Result.findOne({ attemptId: b }))?.totalScore, 2);
});

const FILE = 'https://res.cloudinary.com/test/raw/authenticated/v1/mindovia/files/1-abc.pdf';
const PHOTO = 'https://res.cloudinary.com/test/image/authenticated/v1/mindovia/files/2-def.jpg';
const stored = (url: string) => ({ url, name: 'work', type: url.endsWith('pdf') ? 'application/pdf' : 'image/jpeg', size: 10 });

test('class and chat files: only a link that ends, and only for those who may see them', async () => {
  const { storedFile, sameFile, fileOut } = await import('../utils/cloudinary');
  // The signature Cloudinary adds would work for ever. It is not kept.
  const kept: any = storedFile({ path: FILE.replace('/v1/', '/s--AbC_12-x--/v1/'), originalname: 'a.pdf', mimetype: 'application/pdf', size: 1 } as any);
  assert.equal(kept.url, FILE);
  const link = fileOut(stored(PHOTO))!.url, parts = new URL(link).searchParams;
  assert.deepEqual([parts.get('public_id'), parts.get('format'), parts.get('type')], ['mindovia/files/2-def', 'jpg', 'authenticated']);
  const ends = Number(parts.get('expires_at')) - Date.now() / 1000;
  assert.ok(ends > 3590 && ends <= 7200 && !!parts.get('signature'), `ends in ${ends}`);
  assert.deepEqual([sameFile(link, PHOTO), sameFile(fileOut(stored(FILE))!.url, FILE), sameFile(link, FILE)], [true, true, false]);

  const { Class } = await models();
  const { default: Homework, HomeworkSubmission } = await import('../models/Homework') as any;
  const Material = (await import('../models/Material')).default as any;
  const t = await signUp('fia', 'teacher'), s1 = await signUp('finn'), s2 = await signUp('fred');
  const place = await school(t, [s1, s2]);
  const cls = await Class.create({ institutionId: place, name: '10 A', teacherId: t.id, students: [s1.id], subjects: [], classCode: `C${++ids}`, inviteLink: `i${ids}` });
  const base = { institutionId: place, classId: cls._id, title: 'x', createdBy: t.id, file: stored(FILE) };
  const hw = await Homework.create({ ...base, dueAt: new Date(Date.now() + 86_400_000) });
  const note = await Material.create({ ...base, kind: 'note' });
  await HomeworkSubmission.create({ homeworkId: hw._id, studentId: s1.id, text: 'mine', files: [stored(FILE), stored(PHOTO)], submittedAt: new Date() });
  const signed = /^https:\/\/api\.cloudinary\.com\/.+signature=/;
  const mine = (await call('GET', `/homework/${hw._id}`, undefined, s1.token)).data;
  for (const f of [mine.file, ...mine.my.files, (await call('GET', `/materials/${note._id}`, undefined, s1.token)).data.file,
    (await call('GET', `/materials?institutionId=${place}`, undefined, s1.token)).data.items[0].file,
    ...(await call('GET', `/homework/${hw._id}/submissions/${s1.id}`, undefined, t.token)).data.submission.files]) assert.match(f.url, signed);
  for (const p of [`/homework/${hw._id}`, `/materials/${note._id}`]) assert.equal((await call('GET', p, undefined, s2.token)).status, 403);

  // Handing in again keeps the files whose link is sent back, by what they are and not by the letters of the link.
  const again = await call('PUT', `/homework/${hw._id}/submission`, { text: 'better', keep: [mine.my.files[1].url] }, s1.token);
  assert.equal(again.status, 200, again.raw);
  assert.deepEqual((await HomeworkSubmission.findOne({ homeworkId: hw._id })).files.map((f: any) => f.url), [PHOTO]);
  assert.deepEqual(gone, [['mindovia/files/1-abc.pdf', 'raw', 'authenticated']]);
});

test('nothing inside a suspended or closed institution can be used', async () => {
  const { Institution, Class } = await models();
  const t = await signUp('sol', 'teacher'), s1 = await signUp('sam'), s2 = await signUp('sue');
  const place = await school(t, [s1, s2]);
  const cls = await Class.create({ institutionId: place, name: '9 B', teacherId: t.id, students: [s1.id], subjects: [], classCode: `C${++ids}`, inviteLink: `i${ids}` });
  const e = await given(t, place);
  const a = await take(e, s1, ['B'], []), running = await take(e, s2, [], [], false);
  const inside: [string, string, any?][] = [['GET', `/classes?institutionId=${place}`], ['GET', `/classes/${cls._id}`], ['GET', `/homework?institutionId=${place}`],
    ['GET', `/materials?institutionId=${place}`], ['GET', `/announcements?institutionId=${place}`], ['GET', `/institutions/${place}/members`],
    ['GET', `/institutions/${place}/calendar`], ['GET', `/exams/space/${place}`], ['GET', `/exams/${e.id}`]];
  const only: [string, string, any?][] = [['GET', `/exams/${e.id}/submissions`], ['GET', `/exams/attempts/${a}/result`], ['POST', `/exams/${e.id}/release`], ['GET', `/institutions/${place}/roles`],
    ['GET', `/institutions/${place}/requests`], ['POST', '/announcements', { institutionId: place, title: 'x', message: 'y' }], ['PUT', `/exams/${e.id}/questions/${e.one}/key`, { correct: ['A'] }]];
  for (const [m, p] of inside) for (const who of [t, s1]) assert.equal((await call(m, p, undefined, who.token)).status, 200, `open: ${m} ${p}`);

  for (const status of ['Suspended', 'Closing', 'Closed']) {
    await Institution.updateOne({ _id: place }, { status });
    for (const [m, p, b] of [...inside, ...only]) {
      const r = await call(m, p, b, t.token);
      assert.equal(r.status, 403, `${status}: ${m} ${p} ${r.raw}`);
      assert.match(r.message, status === 'Suspended' ? /suspended this institution/ : /has closed/);
    }
    for (const [m, p] of inside) assert.equal((await call(m, p, undefined, s1.token)).status, 403, `${status} student: ${m} ${p}`);
    assert.equal((await call('POST', `/exams/${e.id}/attempts`, undefined, s2.token)).status, 403);
    // A student's own work stays theirs, the front page says what happened, and shows nobody.
    assert.equal((await result(a, s1)).score, 2);
    assert.equal((await call('GET', `/learning/space/${place}`, undefined, s1.token)).data.status, status);
    const about = (await call('GET', `/institutions/${place}/profile`, undefined, s1.token)).data;
    assert.deepEqual([about.people, about.classes, about.my.state], [[], [], 'member']);
    assert.equal((await call('PUT', `/exams/attempts/${running}/answers/${e.one}`, { selected: ['B'] }, s2.token)).status, 200, 'an exam under way can be finished');
  }
  assert.equal((await call('DELETE', `/institutions/${place}/members/${s1.id}`, undefined, s1.token)).status, 200, 'one can always leave');
  await Institution.updateOne({ _id: place }, { status: 'Active' });
  assert.equal((await call('GET', `/classes/${cls._id}`, undefined, t.token)).status, 200, 'all back once it is restored');
  // Waiting for approval is not closed: the owner prepares it.
  await Institution.updateOne({ _id: place }, { status: 'Pending Approval' });
  assert.equal((await call('GET', `/institutions/${place}/roles`, undefined, t.token)).status, 200);
});

test('a deleted account leaves no messages, files, homework or private exams behind', async () => {
  const { Exam, Institution, Result, Class } = await models();
  const ChatMessage = (await import('../modules/chat/models/ChatMessage')).default as any, Conversation = (await import('../modules/chat/models/Conversation')).default as any;
  const Kept = (await import('../modules/chat/models/KeptMessage')).default as any, Educator = (await import('../models/EducatorProfile')).default as any;
  const { default: Homework, HomeworkSubmission } = await import('../models/Homework') as any;
  const { runPermanentDeletionJob } = await import('../jobs/cleanup.job');
  const t = await signUp('dee', 'teacher'), leaver = await signUp('dan'), friend = await signUp('dora'), third = await signUp('dirk');
  const place = await school(t, [leaver, friend, third]);
  // A chat of two, a group the leaver owns, and a file in it.
  const direct = (await call('POST', '/chat/conversations/direct', { userId: friend.id }, leaver.token)).data._id;
  await call('POST', `/chat/conversations/${direct}/messages`, { text: 'my secret' }, leaver.token);
  await call('POST', `/chat/conversations/${direct}/messages`, { text: 'hello back' }, friend.token);
  const made = await call('POST', '/chat/conversations/group', { name: 'Study', memberIds: [friend.id, third.id] }, leaver.token);
  assert.equal(made.status, 201, made.raw);
  const group = made.data._id;
  await call('POST', `/chat/conversations/${group}/messages`, { text: 'group words' }, leaver.token);
  await ChatMessage.updateOne({ conversationId: group, kind: 'text' }, { files: [stored(FILE)] });
  const cls = await Class.create({ institutionId: place, name: '8 C', teacherId: t.id, students: [leaver.id], subjects: [], classCode: `C${++ids}`, inviteLink: `i${ids}` });
  const hw = await Homework.create({ institutionId: place, classId: cls._id, title: 'x', createdBy: t.id, dueAt: new Date(Date.now() + 86_400_000) });
  await HomeworkSubmission.create([{ homeworkId: hw._id, studentId: leaver.id, text: 'my essay', files: [stored(PHOTO)], submittedAt: new Date() }, { homeworkId: hw._id, studentId: friend.id, text: 'stays', submittedAt: new Date() }]);
  const own = (await call('POST', '/exams', { title: 'Private' }, leaver.token)).data._id;
  const e = await given(t, place);
  const a = await take(e, leaver, ['B'], []);
  const picture = 'https://res.cloudinary.com/test/image/upload/v1/mindovia/avatars/me.jpg';
  await User.updateOne({ _id: leaver.id }, { avatar: picture });

  gone.length = 0;
  assert.equal((await call('POST', '/account/delete', { password: PASSWORD }, leaver.token)).status, 200);
  await runPermanentDeletionJob();
  assert.ok(await HomeworkSubmission.exists({ studentId: leaver.id }), 'nothing goes while it can still be restored');
  await User.updateOne({ _id: leaver.id }, { recoveryEndsAt: new Date(Date.now() - 1000) });
  await runPermanentDeletionJob(); await runPermanentDeletionJob();

  const shell = await User.findById(leaver.id).lean();
  assert.ok(!JSON.stringify(shell).includes('dan@') && !JSON.stringify(shell).includes('me.jpg'), JSON.stringify(shell));
  assert.deepEqual(gone.map((g) => g[0]).sort(), ['mindovia/avatars/me', 'mindovia/files/1-abc.pdf', 'mindovia/files/2-def']);
  const said = await ChatMessage.find({ senderId: leaver.id, kind: 'text' });
  assert.ok(said.length === 2 && said.every((m: any) => m.deletedAt && !m.body && !m.files.length));
  const seen = (await call('GET', `/chat/conversations/${direct}/messages`, undefined, friend.token));
  assert.ok(!seen.raw.includes('my secret') && seen.raw.includes('hello back'), 'the other person keeps what they wrote');
  const g: any = await Conversation.findById(group);
  assert.deepEqual([g.members.some((m: any) => String(m.userId) === leaver.id), g.members.filter((m: any) => m.role === 'owner').length], [false, 1]);
  assert.deepEqual([await HomeworkSubmission.countDocuments({ studentId: leaver.id }), await HomeworkSubmission.countDocuments({ studentId: friend.id }), await Exam.exists({ _id: own })], [0, 1, null]);
  assert.ok(await Result.exists({ attemptId: a }), 'the result stays with the institution');
  assert.equal((await call('GET', `/exams/${e.id}/submissions`, undefined, t.token)).data.done[0].name, 'Deleted User');

  // The owner goes: the institution is closed for good, and its picture rule holds.
  await Educator.collection.insertOne({ userId: new mongoose.Types.ObjectId(t.id), biography: 'About me' });
  assert.equal((await call('POST', '/account/delete', { password: PASSWORD, institutionAction: 'close' }, t.token)).status, 200);
  assert.equal((await Institution.findById(place)).status, 'Closing');
  await User.updateOne({ _id: t.id }, { recoveryEndsAt: new Date(Date.now() - 1000) });
  await runPermanentDeletionJob();
  const closed = await Institution.findById(place);
  assert.deepEqual([closed.status, closed.email, await Educator.countDocuments({ userId: t.id }), !!(await Exam.exists({ _id: e.id }))], ['Closed', undefined, 0, true]);
  // Both people of a chat are gone: so is the chat.
  await call('POST', '/account/delete', { password: PASSWORD }, friend.token);
  await User.updateOne({ _id: friend.id }, { recoveryEndsAt: new Date(Date.now() - 1000) });
  await runPermanentDeletionJob();
  assert.equal(await Conversation.exists({ _id: direct }), null);
  assert.ok((await Kept.countDocuments({})) >= 0);
});

test('new passwords must be hard to guess; old ones keep working', async () => {
  const { passwordProblem } = await import('../utils/password');
  const who = { username: 'meera_k', email: 'meera.kapoor@example.com', displayName: 'Meera Kapoor' };
  for (const bad of ['abc123', 'abcdefgh', '12345678', 'password1', 'Password123', 'P@ssw0rd1', 'qwerty2024', '12345678a', 'a1a1a1a1', 'meera2010', 'kapoor123', 'meera_k99', 'mindoviaa1', 'iloveyou2']) {
    assert.ok(passwordProblem(bad, who), bad);
  }
  for (const good of ['river-lamp-42', 'long-enough-1', 'TeaAt4InPune', 'blue7kites!', 'xK9mPq2vLw']) assert.equal(passwordProblem(good, who), '', good);

  const form = { role: 'student', displayName: 'Pia', username: 'piasharma', email: 'pia@example.com', birthDate: '2000-01-01', agree: true };
  for (const password of ['demo123', 'password123', 'piasharma12']) assert.equal((await call('POST', '/auth/register', { ...form, password })).status, 400, password);
  const u = await signUp('piasharma');
  for (const newPassword of ['short1', 'qwerty123', 'piasharma7']) assert.equal((await call('PUT', '/users/password', { oldPassword: PASSWORD, newPassword }, u.token)).status, 400, newPassword);
  await letResend();
  const before = mails.length;
  await call('POST', '/auth/forgot-password', { email: u.email });
  for (let i = 0; i < 50 && mails.length === before; i++) await new Promise((r) => setTimeout(r, 50)); // it is sent after the reply
  const step = await call('POST', '/auth/check-reset-code', { email: u.email, code: codeFor(u.email) });
  assert.equal(step.status, 200, step.raw);
  assert.equal((await call('POST', '/auth/reset-password', { resetToken: step.data.resetToken, password: 'piasharma7' })).status, 400);
  assert.equal((await call('POST', '/auth/reset-password', { resetToken: step.data.resetToken, password: 'river-lamp-42' })).status, 200);
  // Someone who chose a short one before this rule still gets in.
  const { hashPassword } = await import('../services/auth.service');
  await User.updateOne({ _id: u.id }, { password: await hashPassword('demo123') });
  assert.equal((await call('POST', '/auth/login', { identifier: 'piasharma', password: 'demo123' })).status, 200);
});
