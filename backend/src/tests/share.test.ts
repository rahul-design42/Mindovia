import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';

process.env.JWT_SECRET = 'test-secret';
process.env.LIBRARY_DIR = path.resolve(__dirname, '../../../papers');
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

const chat = (m: string, p: string, body: unknown, who: { token: string }) => call(m, `/chat${p}`, body, who.token);
const inbox = async (who: any) => (await chat('GET', '/conversations', undefined, who)).data as { chats: any[] };
const asking = async (who: any) => (await inbox(who)).chats.filter((c) => c.request === 'in');
const open = async (from: any, to: any) => (await chat('POST', '/conversations/direct', { userId: to.id }, from)).data._id as string;
const say = (who: any, id: string, text: string, more: object = {}) => chat('POST', `/conversations/${id}/messages`, { text, ...more }, who);
const model = async (p: string) => (await import(p)).default as any;
const share = (who: any, what: object) => call('POST', '/share', what, who.token);
const look = (who: any, m: string) => call('GET', `/share/messages/${m}`, undefined, who.token);
const add = (who: any, m: string) => call('POST', `/share/messages/${m}`, {}, who.token);
const last = async (who: any, id: string) => (await chat('GET', `/conversations/${id}/messages`, undefined, who)).data.messages.at(-1);
const q = (section: string, more: object = {}) => ({ sectionId: section, type: 'SINGLE_CORRECT', text: '2 + 2?', options: ['3', '4'], correct: ['B'], marks: 4, negativeMarks: 1, explanation: 'Count.', ...more });
const exam = async (who: any, title = 'Mock 1') => {
  const id = (await call('POST', '/exams', { title }, who.token)).data._id as string;
  const section = (await call('GET', `/exams/${id}/edit`, undefined, who.token)).data.sections[0]._id;
  const r = await call('POST', `/exams/${id}/questions`, q(section), who.token);
  assert.equal(r.status, 201, r.raw);
  return { id, section };
};
const klass = async (id: string, tea: any, students: any[]) => {
  const cls = (await call('POST', '/classes', { institutionId: id, name: 'Batch A' }, tea.token)).data._id as string;
  await call('PUT', `/classes/${cls}/students`, { studentIds: students.map((s) => s.id) }, tea.token);
  return cls;
};

test('a platform admin reaches any adult directly and cannot be blocked', async () => {
  const { tea, s1, s2, out } = await setUp();
  const Block = await model('../models/Block');
  const admin = await signUp('ada');
  // An old block and an old request, from before they were an admin.
  await chat('PUT', `/blocks/${admin.id}`, {}, s1);
  const waiting = await open(admin, s2);
  await say(admin, waiting, 'Hi');
  await User.updateOne({ _id: admin.id }, { globalRole: 'Platform Admin' });
  assert.equal((await chat('GET', `/conversations/${waiting}`, undefined, s2)).data.canBlock, false);
  assert.equal(await open(admin, s2), waiting);
  assert.deepEqual([(await inbox(s2)).chats[0].request, (await say(s2, waiting, 'Hello')).status], [null, 201]);

  const id = await open(admin, s1);
  assert.equal((await say(admin, id, 'About your account')).status, 201, 'the old block does not count');
  const seen = (await chat('GET', `/conversations/${id}`, undefined, s1)).data;
  assert.deepEqual([seen.status, seen.canBlock, seen.blockedByMe, seen.send.ok], ['open', false, false, true]);
  assert.equal((await say(s1, id, 'Thank you')).status, 201);
  assert.equal((await chat('PUT', `/blocks/${admin.id}`, {}, s1)).status, 403);
  assert.equal((await chat('PUT', `/blocks/${admin.id}`, {}, out)).status, 403);
  assert.deepEqual((await chat('GET', '/blocks', undefined, s1)).data, []);
  assert.equal(await Block.countDocuments({}), 1);
  // Also those who take no strangers. More than three messages, as nothing waits to be allowed.
  await chat('PUT', '/settings', { messageMe: 'Contacts' }, out);
  assert.deepEqual((await chat('GET', '/people?q=otto', undefined, admin)).data.map((p: any) => p.displayName), ['otto']);
  const third = await open(admin, out);
  for (let i = 0; i < 5; i++) assert.equal((await say(admin, third, `${i}`)).status, 201);
  // The other way round nothing is new: a person cannot find an admin, and one reached otherwise gets a request.
  assert.deepEqual((await chat('GET', '/people?q=ada', undefined, tea)).data, []);
  assert.equal((await chat('GET', `/conversations/${await open(tea, admin)}`, undefined, tea)).data.request, 'out');
  // An admin may block, and others can still be blocked.
  assert.equal((await chat('PUT', `/blocks/${out.id}`, {}, admin)).status, 200);
  assert.equal((await say(out, third, 'x')).status, 403);
  assert.equal((await chat('PUT', `/blocks/${out.id}`, {}, s1)).status, 200);
  // Students under 18 stay out of reach.
  await User.updateOne({ _id: s2.id }, { birthDate: new Date(Date.now() - 12 * 365.25 * 86400_000) });
  assert.equal((await say(admin, waiting, 'Hi')).status, 403);
  // No longer an admin: an ordinary person again, and the old block with it.
  await User.updateOne({ _id: admin.id }, { globalRole: 'Student' });
  assert.equal((await say(admin, id, 'Hi')).status, 403);
});

test('sharing an exam: a copy of one’s own, ready to take, whatever becomes of the first', async () => {
  const { tea, s1, s2, s3, out } = await setUp();
  const Exam = await model('../modules/exam/models/Exam'), Question = await model('../modules/exam/models/Question'), Passage = await model('../modules/exam/models/Passage');
  const SharedItem = await model('../modules/share/SharedItem');
  const e = await exam(s1);
  await call('POST', `/exams/${e.id}/questions`, q(e.section, { text: 'Why?', passage: { text: 'Read this.' } }), s1.token);
  await call('POST', `/exams/${e.id}/publish`, { audience: 'me' }, s1.token);
  const id = await open(s1, s2);

  assert.equal((await share(s2, { kind: 'exam', id: e.id, conversationIds: [id] })).status, 404, 'not somebody else’s');
  assert.equal((await share(s1, { kind: 'exam', id: e.id })).status, 400, 'to nobody');
  assert.equal((await share(s1, { kind: 'fees', id: e.id, conversationIds: [id] })).status, 400);
  assert.equal((await share(s1, { kind: 'exam', id: { $ne: null }, conversationIds: [id] })).status, 400);
  assert.equal((await share(s1, { kind: 'exam', id: e.id, conversationIds: Array.from({ length: 11 }, () => String(new mongoose.Types.ObjectId())) })).status, 400);
  assert.equal(await SharedItem.countDocuments({}), 0, 'nothing is kept of what was not sent');
  // As a chat and by name: once. A person not known does not get it, and the others do.
  const sent = await share(s1, { kind: 'exam', id: e.id, conversationIds: [id], userIds: [s2.id, s3.id, out.id], text: 'Try this', clientId: 'c1' });
  assert.deepEqual([sent.status, sent.data.sent.length, sent.data.failed.map((f: any) => f.id)], [201, 2, [out.id]], sent.raw);
  // A retry sends nothing twice and leaves nothing behind.
  await share(s1, { kind: 'exam', id: e.id, conversationIds: [id], text: 'Try this', clientId: 'c1' });
  assert.equal(await SharedItem.countDocuments({}), 1);

  const m = await last(s2, id);
  assert.deepEqual([m.text, m.shared], ['Try this', { kind: 'exam', title: 'Mock 1', line: '2 questions · 60 min · 8 marks' }]);
  const seen = await look(s2, m._id);
  assert.deepEqual([seen.data.by, seen.data.sections, seen.data.have], ['sid', [{ title: 'Section 1', questions: 2 }], null]);
  assert.ok(!/correct|Count\.|2 \+ 2/.test(seen.raw), 'no questions or answers before it is added');
  assert.equal((await look(s1, m._id)).data.have.id, e.id, 'the sender has the first one');
  assert.deepEqual([(await look(tea, m._id)).status, (await add(tea, m._id)).status], [404, 404], 'only who can read the message');

  // The first one is deleted: the copy can still be made, once, also when asked twice at the same moment.
  assert.equal((await call('DELETE', `/exams/${e.id}`, undefined, s1.token)).status, 200);
  const [a, b] = await Promise.all([add(s2, m._id), add(s2, m._id)]);
  assert.deepEqual([a.status, b.status], [201, 201], a.raw + b.raw);
  assert.equal((await add(s2, m._id)).data.id, a.data.id);
  assert.equal(await Exam.countDocuments({ ownerId: s2.id }), 1);
  const copy = (await call('GET', `/exams/${a.data.id}/edit`, undefined, s2.token)).data;
  assert.deepEqual([copy.title, copy.status, copy.totalMarks, copy.questions.map((x: any) => x.correct), copy.passages[0].text, copy.questions[1].passageId], ['Mock 1', 'published', 8, [['B'], ['B']], 'Read this.', copy.passages[0]._id]);
  assert.equal((await call('POST', `/exams/${a.data.id}/attempts`, undefined, s2.token)).status, 201, 'ready to take');
  // It is theirs alone: they delete it, and may add it again.
  assert.equal((await call('GET', `/exams/${a.data.id}`, undefined, s1.token)).status, 404);
  await call('DELETE', `/exams/${a.data.id}`, undefined, s2.token);
  assert.notEqual((await add(s2, m._id)).data.id, a.data.id);

  // Taken back for everyone, or cleared for oneself: it can no longer be added. Copies stay.
  const other = (await chat('GET', '/conversations', undefined, s3)).data.chats[0]._id;
  const theirs = (await last(s3, other))._id;
  await chat('DELETE', `/conversations/${other}`, undefined, s3);
  assert.equal((await add(s3, theirs)).status, 404);
  const gone = await chat('DELETE', `/messages/${m._id}?for=everyone`, undefined, s1);
  assert.deepEqual([gone.data.shared, (await add(s2, m._id)).status, await Exam.countDocuments({ ownerId: s2.id })], [null, 404, 1]);
  void Question; void Passage;
});

test('drafts, faulty questions, exams taken down, and requests', async () => {
  const { s1, s2, out } = await setUp();
  const Exam = await model('../modules/exam/models/Exam'), Question = await model('../modules/exam/models/Question');
  const id = await open(s1, s2);
  const e = await exam(s1, 'Draft');
  const first = (await call('GET', `/exams/${e.id}/edit`, undefined, s1.token)).data.questions[0]._id;
  await call('POST', `/exams/${e.id}/questions`, q(e.section, { text: 'No key' }), s1.token);
  await Question.updateOne({ examId: e.id, questionText: 'No key' }, { $unset: { correctAnswer: 1 } });
  // A question without its answer: the copy is a draft too, to be finished.
  await share(s1, { kind: 'exam', id: e.id, conversationIds: [id] });
  assert.equal((await add(s2, (await last(s2, id))._id)).data.screen, 'editExam');
  // One found faulty is left out; with nothing left there is nothing to share.
  await Question.updateOne({ _id: first }, { cancelled: true });
  await share(s1, { kind: 'exam', id: e.id, conversationIds: [id] });
  const m = await last(s2, id);
  assert.match(m.shared.line, /^1 question ·/);
  await Question.updateMany({ examId: e.id }, { cancelled: true });
  assert.equal((await share(s1, { kind: 'exam', id: e.id, conversationIds: [id] })).status, 400);
  // Taken down by Mindoviaa: not shared any more, and not added from an earlier message either.
  await Exam.updateOne({ _id: e.id }, { blocked: true });
  assert.equal((await share(s1, { kind: 'exam', id: e.id, conversationIds: [id] })).status, 403);
  assert.deepEqual([(await look(s2, m._id)).data.removed, (await add(s2, m._id)).status], [true, 403]);
  // Not to a stranger before they accept.
  const mine = await exam(out);
  const asked = await open(out, s1);
  assert.equal((await share(out, { kind: 'exam', id: mine.id, conversationIds: [asked] })).status, 400);
  await say(out, asked, 'Hi');
  await chat('POST', `/conversations/${asked}/accept`, {}, s1);
  assert.equal((await share(out, { kind: 'exam', id: mine.id, conversationIds: [asked] })).status, 201);
  // In a chat's own way of sending, and not once blocked.
  assert.equal((await say(out, asked, '', { share: { kind: 'exam', id: mine.id } })).data.shared.title, 'Mock 1');
  await chat('PUT', `/blocks/${out.id}`, {}, s1);
  assert.equal((await say(out, asked, '', { share: { kind: 'exam', id: mine.id } })).status, 403);
});

test('an institution’s exam is shared only when its answers are open to all', async () => {
  const { id, tea, s1, s2, s3, out } = await setUp();
  const Exam = await model('../modules/exam/models/Exam'), Member = await model('../models/InstitutionMember');
  const e = await exam(tea, 'Term test');
  const kept = { kind: 'exam', id: e.id };
  assert.equal((await call('POST', `/exams/${e.id}/publish`, { audience: 'institution', institutionId: id, results: 'manual' }, tea.token)).status, 200);
  const tell = async (who: any) => (await share(who, { ...kept, userIds: [who === s2 ? s1.id : s2.id] })).status;
  const listed = async (who: any) => JSON.stringify((await call('GET', '/share', undefined, who.token)).data).includes(e.id);
  assert.deepEqual([await tell(tea), await tell(s1), await tell(out)], [403, 403, 404]);
  assert.deepEqual([await listed(tea), await listed(s1), (await call('GET', `/exams/${e.id}`, undefined, tea.token)).data.canShare], [false, false, false]);
  const take = async (who: any) => {
    const a = (await call('POST', `/exams/${e.id}/attempts`, undefined, who.token)).data.attemptId;
    assert.equal((await call('POST', `/exams/attempts/${a}/submit`, undefined, who.token)).status, 200);
  };
  await take(s1); await take(s2);
  await call('POST', `/exams/${e.id}/release`, undefined, tea.token);
  assert.deepEqual([await tell(s1), await tell(tea), await listed(s1)], [403, 403, false], 'someone has still to take it');
  await take(s3);
  await call('POST', `/exams/${e.id}/release`, undefined, tea.token);
  assert.deepEqual([await tell(s1), await tell(tea), await listed(s1), await listed(tea), (await call('GET', `/exams/${e.id}`, undefined, s1.token)).data.canShare], [201, 201, true, true, true]);
  // The copy is personal: nothing of the institution or of the sender's attempt comes along.
  const m = (await chat('GET', `/conversations/${await open(s2, s1)}/messages`, undefined, s2)).data.messages[0];
  const mine = await Exam.findById((await add(s2, m._id)).data.id);
  assert.deepEqual([mine.visibility, mine.institutionId, mine.examCategory, mine.status], ['private', undefined, 'PERSONAL', 'published']);
  // Somebody who has left cannot share it.
  await Member.deleteOne({ institutionId: id, userId: s1.id });
  assert.notEqual(await tell(s1), 201);
});

test('homework, notes and past papers; the list, saved copies, and their files', async () => {
  const { id, tea, s1, s2, s3, out } = await setUp();
  const Homework = await model('../models/Homework'), SavedItem = await model('../models/SavedItem'), SharedItem = await model('../modules/share/SharedItem');
  const KeptMessage = await model('../modules/chat/models/KeptMessage'), Report = await model('../models/Report');
  const cloudinary = (await import('cloudinary')).v2 as any;
  const erased: string[] = [];
  cloudinary.uploader.destroy = async (file: string) => void erased.push(file);
  const cls = await klass(id, tea, [s1, s2]);
  const hw = (await call('POST', '/homework', { classId: cls, title: 'Sums', instructions: 'Do 1 to 5', dueAt: new Date(Date.now() + 86400_000) }, tea.token)).data._id;
  const url = 'https://res.cloudinary.com/test/raw/authenticated/v1/mindovia/files/sheet.pdf';
  await Homework.updateOne({ _id: hw }, { file: { url, name: 'sheet.pdf', type: 'application/pdf', size: 10 } });
  await call('PUT', `/homework/${hw}/submission`, { text: 'My secret answer' }, s1.token);
  const note = (await call('POST', '/materials', { classId: cls, title: 'Chapter 1', text: 'Read it.' }, tea.token)).data._id;

  // Only what one can open.
  assert.equal((await share(s3, { kind: 'homework', id: hw, userIds: [s1.id] })).status, 404, 'not in the class');
  assert.equal((await share(out, { kind: 'material', id: note, userIds: [s1.id] })).status, 404);
  const groups = (await call('GET', '/share', undefined, s1.token)).data;
  assert.deepEqual(groups.map((g: any) => [g.title, g.items.map((i: any) => i.title)]), [['Homework', ['Sums']], ['Notes and lectures', ['Chapter 1']]]);
  assert.deepEqual((await call('GET', '/share', undefined, s3.token)).data, []);

  const c3 = await open(s1, s3), c2 = await open(s1, s2);
  assert.equal((await share(s1, { kind: 'homework', id: hw, conversationIds: [c3, c2] })).data.sent.length, 2);
  // Someone of the same class has it already, and is led there.
  const m2 = (await last(s2, c2))._id, m3 = (await last(s3, c3))._id;
  assert.deepEqual([(await look(s2, m2)).data.have, (await add(s2, m2)).data], [{ screen: 'homework', id: hw }, { screen: 'homework', id: hw }]);
  const seen = await look(s3, m3);
  assert.deepEqual([seen.data.text, seen.data.file.name, seen.raw.includes('secret'), seen.data.have], ['Do 1 to 5', 'sheet.pdf', false, null]);
  assert.match(seen.data.file.url, /api\.cloudinary\.com/, 'a link that ends');
  const mine = (await add(s3, m3)).data;
  assert.equal((await add(s3, m3)).data.id, mine.id);
  assert.equal(mine.screen, 'savedItem');

  // The homework is removed: the file stays for as long as a copy uses it.
  await call('DELETE', `/homework/${hw}`, undefined, tea.token);
  assert.deepEqual(erased, []);
  assert.deepEqual((await call('GET', '/saved', undefined, s3.token)).data.map((x: any) => [x.title, x.file.name, x.done]), [['Sums', 'sheet.pdf', false]]);
  assert.equal((await call('PATCH', `/saved/${mine.id}`, { done: true }, s3.token)).data.done, true);
  assert.equal((await call('PATCH', `/saved/${mine.id}`, { done: 'x' }, s3.token)).status, 400);
  assert.deepEqual([(await call('GET', `/saved/${mine.id}`, undefined, s1.token)).status, (await call('DELETE', `/saved/${mine.id}`, undefined, s1.token)).status], [404, 404]);
  // Handed on again, from the saved copy.
  assert.equal((await share(s3, { kind: 'saved', id: mine.id, userIds: [tea.id] })).status, 201);
  assert.equal((await share(s1, { kind: 'saved', id: mine.id, userIds: [tea.id] })).status, 404);

  // A report tells what was shared, and a message taken back can still be reported.
  await chat('DELETE', `/messages/${m3}?for=everyone`, undefined, s1);
  assert.equal((await call('POST', '/reports', { kind: 'message', targetId: m3, reason: 'other', description: 'Not nice' }, s3.token)).status, 201);
  assert.match((await Report.findOne({})).snapshot, /Homework: Sums[\s\S]*Do 1 to 5/);

  // When the last thing that uses it is gone, the file goes.
  await call('DELETE', `/saved/${mine.id}`, undefined, s3.token);
  const { purgeKeptMessages, forgetPerson } = await import('../modules/chat/chat.service');
  await forgetPerson(s1.id); await forgetPerson(s3.id);
  assert.deepEqual([erased, await SharedItem.countDocuments({})], [[], 1], 'kept for the report');
  await KeptMessage.updateMany({}, { keptAt: new Date(0) });
  await purgeKeptMessages();
  assert.deepEqual([erased, await SharedItem.countDocuments({}), await SavedItem.countDocuments({})], [['mindovia/files/sheet.pdf'], 0, 0]);

  // A past paper is the same for everyone: adding puts it on one's list.
  const paper = (await call('GET', '/library', undefined, s2.token)).data[0].parts[0].papers[0]._id;
  const c = await open(s2, tea);
  assert.equal((await share(s2, { kind: 'exam', id: paper, conversationIds: [c] })).status, 201);
  assert.equal((await share(s2, { kind: 'exam', id: 'gate-cse-1950', conversationIds: [c] })).status, 404);
  const p = await last(tea, c);
  assert.deepEqual([p.shared.kind, (await add(tea, p._id)).data], ['paper', { screen: 'instructions', id: paper }]);
  assert.equal((await look(tea, p._id)).data.have.id, paper);
});
