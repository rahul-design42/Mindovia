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



let Attempt: any, Member: any, Question: any, Passage: any, Allowance: any;
const gone: string[] = [];
const setUp = async (names: string[]) => {
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
  mails.length = 0;
  gone.length = 0;
  const Institution = (await import('../models/Institution')).default;
  Member = (await import('../models/InstitutionMember')).default;
  Attempt = (await import('../modules/exam/models/ExamAttempt')).default;
  Question = (await import('../modules/exam/models/Question')).default;
  Passage = (await import('../modules/exam/models/Passage')).default;
  Allowance = (await import('../modules/exam/models/ExamAllowance')).default;
  // No picture leaves this computer: the file service is replaced by one that only remembers.
  const { v2 } = await import('cloudinary');
  const { PassThrough } = await import('node:stream');
  (v2.uploader as any).upload_stream = (options: any, done: any) => {
    const s = new PassThrough();
    let sent = '';
    s.on('data', (d) => (sent += d)).on('end', () => sent === 'bad' ? done({ http_code: 400, message: 'An unknown file format not allowed' }) : done(null, { secure_url: `https://res.cloudinary.com/test/image/authenticated/s--abc--/v1/${options.folder}/${options.public_id}.png`, bytes: 3, public_id: options.public_id }));
    return s;
  };
  (v2.uploader as any).destroy = async (id: string, options: any) => void (options?.type === 'authenticated' && gone.push(id));
  const tia = await signUp('tia', 'teacher');
  const students = await Promise.all(names.map((n) => signUp(n)));
  const place: any = await Institution.create({ name: 'Oak', institutionType: 'School', slug: 'oak', ownerId: tia.id, status: 'Active', studentJoinCode: 'OAKST123', teacherJoinCode: 'OAKTE123' });
  await Member.create([{ institutionId: place._id, userId: tia.id, role: 'Owner', status: 'Active' }, ...students.map((s) => ({ institutionId: place._id, userId: s.id, role: 'Student', status: 'Active' }))]);
  return { tia, students, place: String(place._id) };
};
type Who = { token: string; id: string };
const ex = (m: string, p: string, who: Who, body?: unknown) => call(m, `/exams${p}`, body, who.token);
/** Sends a question as a form, with pictures by place; `!` makes it one the file service refuses. */
const form = async (method: string, path: string, who: Who, question: object, pictures: string[]) => {
  const f = new FormData();
  f.append('question', JSON.stringify(question));
  for (const p of pictures) f.append(p.replace('!', ''), new Blob([p.endsWith('!') ? 'bad' : 'png'], { type: 'image/png' }), `${p}.png`);
  const res = await fetch(`${base}/exams${path}`, { method, headers: { authorization: `Bearer ${who.token}` }, body: f });
  const json: any = await res.json();
  return { status: res.status, message: json.message, data: json.data };
};
const draft = async (who: Who) => {
  const id = (await ex('POST', '/', who, { title: 'Test' })).data._id;
  return { id, section: (await ex('GET', `/${id}/edit`, who)).data.sections[0]._id };
};
const one = (section: string, more: object = {}) => ({ sectionId: section, type: 'SINGLE_CORRECT', text: 'Q', options: ['1', '2', '3', '4'], correct: ['B'], marks: 4, negativeMarks: 1, ...more });

test('a number as the answer, and part of the marks', async () => {
  const { tia } = await setUp([]);
  const { id, section } = await draft(tia);
  const bad = [[], ['x'], ['1e5']];
  for (const correct of bad) assert.equal((await ex('POST', `/${id}/questions`, tia, one(section, { type: 'NUMERIC', correct }))).status, 400);
  const exact = (await ex('POST', `/${id}/questions`, tia, one(section, { type: 'NUMERIC', correct: ['9.80'] }))).data;
  const range = (await ex('POST', `/${id}/questions`, tia, one(section, { type: 'NUMERIC', correct: ['2.6', '२.४'] }))).data;
  assert.deepEqual([exact.correct, range.correct, exact.options], [['9.8'], ['2.4', '2.6'], []]);
  const many = (await ex('POST', `/${id}/questions`, tia, one(section, { type: 'MULTIPLE_CORRECT', correct: ['A', 'B', 'D'], marks: 4, partial: true }))).data;
  const strict = (await ex('POST', `/${id}/questions`, tia, one(section, { type: 'MULTIPLE_CORRECT', correct: ['A', 'B'] }))).data;
  assert.equal((await ex('POST', `/${id}/publish`, tia, { audience: 'me' })).status, 200);

  const take = async (answers: [string, object][]) => {
    const a = (await ex('POST', `/${id}/attempts`, tia)).data.attemptId;
    for (const [q, body] of answers) assert.equal((await ex('PUT', `/attempts/${a}/answers/${q}`, tia, body)).status, 200);
    await ex('POST', `/attempts/${a}/submit`, tia);
    return { r: (await ex('GET', `/attempts/${a}/result`, tia)).data, s: (await ex('GET', `/attempts/${a}/solutions`, tia)).data.questions, a };
  };
  const first = await take([[exact._id, { text: '9.8' }], [range._id, { text: '2.40' }], [many._id, { selected: ['A', 'D'] }], [strict._id, { selected: ['A'] }]]);
  assert.deepEqual([first.r.score, first.r.right, first.r.partial, first.r.wrong], [4 + 4 + 2.67 - 1, 2, 1, 1]);
  assert.deepEqual(first.s.map((q: any) => q.state), ['right', 'right', 'partial', 'wrong']);
  // One wrong option among them, a number out of the range, and something that is not yet a number.
  const second = await take([[exact._id, { text: '-' }], [range._id, { text: '2.61' }], [many._id, { selected: ['A', 'C'] }], [strict._id, { selected: ['A', 'B'] }]]);
  assert.deepEqual(second.s.map((q: any) => q.state), ['skipped', 'wrong', 'wrong', 'right']);
  // What is being written comes back as it was.
  const open = (await ex('POST', `/${id}/attempts`, tia)).data.attemptId;
  await ex('PUT', `/attempts/${open}/answers/${exact._id}`, tia, { text: '2.' });
  const paper = (await ex('GET', `/attempts/${open}`, tia)).data;
  assert.deepEqual([paper.answers[0].text, paper.answers[0].selected], ['2.', []]);
  assert.ok(!JSON.stringify(paper.questions).includes('"correct"'));
  // Practice takes numbers too, and the key can be put right.
  const check = await call('POST', '/practice/answers', { questionId: exact._id, text: '9.8' }, tia.token);
  assert.deepEqual([check.status, check.data?.state], [200, 'right'], check.raw);
  assert.equal((await ex('PUT', `/${id}/questions/${exact._id}/key`, tia, { correct: ['9.7', '9.9'] })).status, 200);
  assert.deepEqual((await ex('GET', `/${id}/edit`, tia)).data.questions[0].correct, ['9.7', '9.9']);
});

test('pictures and passages: private, shared by a copy, and removed with the last question that uses them', async () => {
  const { tia, students: [sam] } = await setUp(['sam']);
  const { id, section } = await draft(tia);
  assert.equal((await form('POST', `/${id}/questions`, sam, one(section), ['image'])).status, 404, 'only the owner of the draft');
  const made = await form('POST', `/${id}/questions`, tia, one(section, {
    text: '', image: 'new', options: [{ image: 'new' }, { text: 'two' }, { text: 'three', image: 'new' }], correct: ['A'], passage: { text: 'Read this.', image: 'new' }
  }), ['image', 'option0', 'option2', 'passage']);
  assert.equal(made.status, 201, made.message);
  const q = made.data;
  assert.ok(q.image.url.includes('expires_at') && !q.image.url.includes('s--abc--'), q.image.url);
  assert.deepEqual(q.options.map((o: any) => [o.text, !!o.image]), [['', true], ['two', false], ['three', true]]);
  // An address in the request is never believed, and a picture that did not come is refused, with the others taken away again.
  const theirs = await ex('POST', `/${id}/questions`, tia, one(section, { image: 'https://res.cloudinary.com/test/image/authenticated/v1/mindovia/files/secret.png', options: [{ text: '1', image: { url: 'x' } }, '2'], correct: ['A'] }));
  assert.deepEqual([theirs.data.image, theirs.data.options[0].image], [null, null]);
  assert.equal((await form('POST', `/${id}/questions`, tia, one(section, { image: 'new', options: [{ image: 'new' }, '2'] }), ['image'])).status, 400);
  assert.equal(gone.length, 1);
  // One the file service cannot read: a plain answer, and the good one sent with it does not stay behind.
  const unread = await form('POST', `/${id}/questions`, tia, one(section, { image: 'new', options: [{ image: 'new' }, '2'], correct: ['A'] }), ['image!', 'option0']);
  assert.deepEqual([unread.status, unread.message], [400, 'That file could not be read. Choose another one.']);
  assert.equal(gone.length, 2);
  gone.pop();
  await ex('DELETE', `/${id}/questions/${theirs.data._id}`, tia);

  // A second question about the same passage; an option keeps its picture when the one before it is removed.
  const passage = (await ex('GET', `/${id}/edit`, tia)).data.passages[0];
  const second = await ex('POST', `/${id}/questions`, tia, one(section, { passage: { _id: passage._id, text: 'Read this well.', image: 'keep' } }));
  assert.equal(second.data.passageId, passage._id);
  const moved = await ex('PATCH', `/${id}/questions/${q._id}`, tia, one(section, { text: 'x', image: 'keep', options: [{ text: 'two' }, { text: 'three', image: 'C' }], correct: ['B'] }));
  assert.deepEqual([moved.data.options.map((o: any) => !!o.image), !!moved.data.image, moved.data.passageId], [[false, true], true, passage._id]);
  assert.equal(gone.length, 2, 'the picture of the removed option went');

  const copy = (await ex('POST', `/${id}/copy`, tia)).data._id;
  const copied = (await ex('GET', `/${copy}/edit`, tia)).data;
  assert.equal(copied.passages[0].text, 'Read this well.');
  assert.notEqual(copied.passages[0]._id, passage._id);
  assert.ok(copied.questions.every((x: any) => x.passageId === copied.passages[0]._id) && copied.questions[0].image);
  assert.equal((await ex('DELETE', `/${id}`, tia)).status, 200);
  assert.equal(gone.length, 2, 'the copy still uses them');
  for (const x of copied.questions) await ex('DELETE', `/${copy}/questions/${x._id}`, tia);
  assert.deepEqual([gone.length, await Passage.countDocuments()], [5, 0]);
});

test('each student has their own order, the same every time, and the marks do not depend on it', async () => {
  const { tia, students, place } = await setUp(['sam', 'sue', 'sid', 'sol']);
  const { id, section } = await draft(tia);
  const passage = (await ex('POST', `/${id}/questions`, tia, one(section, { text: 'P1', passage: { text: 'Text' } }))).data.passageId;
  for (let i = 0; i < 8; i++) await ex('POST', `/${id}/questions`, tia, one(section, { text: `N${i}` }));
  await ex('POST', `/${id}/questions`, tia, one(section, { text: 'P2', passage: { _id: passage, text: 'Text' } }));
  await ex('POST', `/${id}/questions`, tia, one(section, { text: 'ALL', options: ['x', 'y', 'z', 'All of the above'], correct: ['D'] }));
  await ex('POST', `/${id}/questions`, tia, one(section, { text: 'BOTH', options: ['x', 'y', 'Both (a) and (b)', 'z'], correct: ['C'] }));
  assert.equal((await ex('POST', `/${id}/publish`, tia, { audience: 'institution', institutionId: place, shuffleQuestions: true, shuffleOptions: true })).status, 200);
  const orders = new Set<string>(), options = new Set<string>();
  for (const s of students) {
    const a = (await ex('POST', `/${id}/attempts`, s)).data.attemptId;
    const read = async () => (await ex('GET', `/attempts/${a}`, s)).data.questions;
    const paper = await read();
    const texts = paper.map((x: any) => x.text);
    assert.deepEqual((await read()).map((x: any) => [x.text, x.options.map((o: any) => o.key)]), paper.map((x: any) => [x.text, x.options.map((o: any) => o.key)]));
    assert.equal(Math.abs(texts.indexOf('P1') - texts.indexOf('P2')), 1, 'questions of a passage stay together');
    assert.equal(paper.find((x: any) => x.text === 'ALL').options[3].key, 'D');
    assert.deepEqual(paper.find((x: any) => x.text === 'BOTH').options.map((o: any) => o.key), ['A', 'B', 'C', 'D']);
    orders.add(texts.join());
    options.add(paper.find((x: any) => x.text === 'N0').options.map((o: any) => o.key).join());
    for (const x of paper) await ex('PUT', `/attempts/${a}/answers/${x._id}`, s, { selected: [x.text === 'ALL' ? 'D' : x.text === 'BOTH' ? 'C' : 'B'] });
    await ex('POST', `/attempts/${a}/submit`, s);
    const r = (await ex('GET', `/attempts/${a}/result`, s)).data;
    assert.equal(r.score, r.max);
    // The teacher, reading this attempt, sees it as the student did.
    const solved = (await ex('GET', `/attempts/${a}/solutions`, tia)).data.questions;
    assert.deepEqual(solved.map((x: any) => x.text), texts);
  }
  assert.ok(orders.size > 1 && options.size > 1);
});

test('rank, percentile, analysis and the spreadsheet', async () => {
  const { tia, students, place } = await setUp(['ann', 'bob', 'cat', 'dan']);
  const { id, section } = await draft(tia);
  const qs: string[] = [];
  for (let i = 0; i < 4; i++) qs.push((await ex('POST', `/${id}/questions`, tia, one(section, { text: `N${i}` }))).data._id);
  await ex('POST', `/${id}/publish`, tia, { audience: 'institution', institutionId: place });
  const sit = async (who: Who, right: number, wrong = 0) => {
    const a = (await ex('POST', `/${id}/attempts`, who)).data.attemptId;
    for (let i = 0; i < right + wrong; i++) await ex('PUT', `/attempts/${a}/answers/${qs[i]}`, who, { selected: [i < right ? 'B' : 'C'] });
    await ex('POST', `/attempts/${a}/submit`, who);
    return a as string;
  };
  const result = async (who: Who, a: string) => (await ex('GET', `/attempts/${a}/result`, who)).data;
  const [ann, bob, cat, dan] = students;
  const a = await sit(ann, 4), b = await sit(bob, 2), c2 = await sit(cat, 2);
  await sit(tia, 4); // the teacher tries it, and is not ranked
  assert.equal((await result(bob, b)).standing, null, 'not before everyone has taken it');
  const d = await sit(dan, 0, 2);
  assert.deepEqual((await result(ann, a)).standing, { rank: 1, of: 4, percentile: 100, average: 7.5, highest: 16 });
  assert.deepEqual([(await result(bob, b)).standing.rank, (await result(cat, c2)).standing.rank, (await result(dan, d)).standing.rank], [2, 2, 4]);
  assert.deepEqual([(await result(bob, b)).standing.percentile, (await result(dan, d)).standing.percentile], [75, 25]);

  assert.equal((await ex('GET', `/${id}/analysis`, ann)).status, 404);
  const an = (await ex('GET', `/${id}/analysis`, tia)).data;
  assert.deepEqual(an.summary, { of: 4, average: 7.5, highest: 16, lowest: -2, median: 8 });
  assert.deepEqual(an.spread, [1, 0, 0, 0, 0, 2, 0, 0, 0, 1]);
  assert.deepEqual([an.questions[0].count.right, an.questions[0].count.wrong, an.questions[0].chosen.B, an.questions[0].chosen.C, an.questions[3].count.skipped], [3, 1, 3, 1, 3]);
  assert.deepEqual(an.ranking.map((r: any) => r.rank), [1, 2, 2, 4]);

  await User.updateOne({ _id: ann.id }, { displayName: '=HYPERLINK("x")' });
  assert.equal((await ex('POST', `/${id}/download`, ann)).status, 404);
  const { path } = (await ex('POST', `/${id}/download`, tia)).data;
  const file = await fetch(base + path);
  const text = Buffer.from(await file.arrayBuffer()).toString('utf8');
  assert.ok(file.headers.get('content-disposition')?.includes('.csv') && file.headers.get('cache-control') === 'no-store');
  assert.ok(text.startsWith('\uFEFFRank,Name') && text.includes(`"'=HYPERLINK(""x"")"`), text);
  assert.equal((await fetch(`${base}/downloads/${tia.token}`)).status, 404, 'a sign-in token is no download link');
  await Member.updateOne({ userId: tia.id }, { status: 'Suspended' });
  await User.updateOne({ _id: tia.id }, { suspendedAt: new Date() });
  assert.equal((await fetch(base + path)).status, 404);
});

test('the ranking can be left out', async () => {
  const { tia, students: [sam, sue], place } = await setUp(['sam', 'sue']);
  const { id, section } = await draft(tia);
  await ex('POST', `/${id}/questions`, tia, one(section));
  await ex('POST', `/${id}/publish`, tia, { audience: 'institution', institutionId: place, showRank: false });
  const ids: string[] = [];
  for (const s of [sam, sue]) {
    ids.push((await ex('POST', `/${id}/attempts`, s)).data.attemptId);
    await ex('POST', `/attempts/${ids.at(-1)}/submit`, s);
  }
  assert.equal((await ex('GET', `/attempts/${ids[0]}/result`, sam)).data.standing, null);
  assert.equal((await ex('GET', `/attempts/${ids[0]}/result`, tia)).data.standing.of, 2);
});

test('more time, taking it late and taking it again, for one student', async () => {
  const { tia, students: [sam, sue], place } = await setUp(['sam', 'sue']);
  const Exam = (await import('../modules/exam/models/Exam')).default as any;
  const { id, section } = await draft(tia);
  await ex('POST', `/${id}/questions`, tia, one(section));
  await ex('PATCH', `/${id}`, tia, { durationMinutes: 60 });
  await ex('POST', `/${id}/publish`, tia, { audience: 'institution', institutionId: place });
  const allow = (who: Who, body: object, by: Who = tia) => ex('PUT', `/${id}/students/${who.id}/allowance`, by, body);
  const minutes = async (a: string) => {
    const x = await Attempt.findById(a);
    return Math.round((x.scheduledEndTime.getTime() - x.startTime.getTime()) / 60_000);
  };
  assert.equal((await allow(sam, { extraMinutes: 30 }, sam)).status, 404);
  assert.equal((await allow(tia, { extraMinutes: 30 })).status, 404, 'students only');
  assert.equal((await allow(sam, { extraMinutes: 30 })).status, 200);
  assert.equal((await ex('GET', `/${id}`, sam)).data.durationMinutes, 90);
  const a = (await ex('POST', `/${id}/attempts`, sam)).data.attemptId;
  assert.equal(await minutes(a), 90);
  // Given while it runs, it moves the end.
  await allow(sam, { extraMinutes: 45 });
  assert.equal(await minutes(a), 105);
  const clock = (await ex('GET', `/attempts/${a}/clock`, sam)).data;
  assert.equal(new Date(clock.endsAt).getTime(), (await Attempt.findById(a)).scheduledEndTime.getTime());
  assert.equal((await ex('GET', `/attempts/${a}/clock`, sue)).status, 404);
  assert.equal((await allow(sam, { again: true })).status, 400, 'still taking it');
  await ex('POST', `/attempts/${a}/submit`, sam);
  assert.equal((await allow(sam, { extraMinutes: 50 })).status, 400);

  // It closes. Sue missed it; the answers are out, until she is let in.
  await Exam.updateOne({ _id: id }, { 'publishSettings.endAt': new Date(Date.now() - 60_000) });
  assert.equal((await ex('POST', `/${id}/attempts`, sue)).status, 400);
  assert.equal((await ex('GET', `/attempts/${a}/result`, sam)).data.answersOpen, true);
  const until = new Date(Date.now() + 3_600_000).toISOString();
  assert.equal((await allow(sue, { until })).status, 200);
  assert.equal((await ex('GET', `/attempts/${a}/result`, sam)).data.answersOpen, false);
  const late = (await ex('POST', `/${id}/attempts`, sue)).data.attemptId;
  assert.equal(await minutes(late), 60, 'the full time');
  await ex('POST', `/attempts/${late}/submit`, sue);

  // Again: the first attempt stays readable for the teacher and counts nowhere.
  assert.equal((await allow(sam, { again: true })).status, 400, 'it has closed, so until when?');
  assert.equal((await allow(sam, { again: true, until })).status, 200);
  assert.deepEqual([(await ex('GET', `/attempts/${a}/result`, sam)).status, (await ex('GET', `/attempts/${a}/result`, tia)).status], [404, 200]);
  assert.deepEqual((await ex('GET', '/attempts', sam)).data.attempts, []);
  const board = (await ex('GET', `/${id}/submissions`, tia)).data;
  const missing = board.missing.find((m: any) => m.name === 'sam');
  assert.deepEqual([missing.earlier, missing.extraMinutes, !!missing.until], [[a], 45, true]);
  const again = (await ex('POST', `/${id}/attempts`, sam)).data.attemptId;
  assert.ok(again && again !== a);
  assert.equal((await ex('POST', `/${id}/attempts`, sam)).data.attemptId, again, 'one at a time');
  await ex('POST', `/attempts/${again}/submit`, sam);
  assert.equal((await ex('GET', `/${id}/analysis`, tia)).data.summary.of, 2);
  assert.ok((await Allowance.findOne({ userId: sam.id })).changes.length >= 3);
  const told = (await call('GET', '/notifications', undefined, sam.token)).data.items.map((n: any) => n.body).join('|');
  assert.ok(told.includes('You have 30 extra minutes') && told.includes('You can take it again until'), told);
});
