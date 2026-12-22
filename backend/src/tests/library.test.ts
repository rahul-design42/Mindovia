import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';

process.env.JWT_SECRET = 'test-secret';
process.env.ENCRYPTION_KEY = 'ab'.repeat(32);
process.env.NODE_ENV = 'development';
process.env.BREVO_API_KEY = '';
process.env.MAIL_FROM = '';
process.env.FIREBASE_SERVICE_ACCOUNT = '';
process.env.LIBRARY_DIR = '';
for (const k of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) process.env[k] = 'test';

import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';

/* The whole way: the real papers are uploaded to a stand-in for Firestore, and the server reads them from there. */

let db: MongoMemoryReplSet;
let server: http.Server, store: http.Server;
let base = '';
let LibraryItem: any, LibraryAttempt: any, papers: any, upload: any;
const docs = new Map<string, any>();
let down = false;
let drops = 0; // how many of the next requests lose their connection
const mails: string[] = [];
const realLog = console.log, realError = console.error;

const call = async (method: string, at: string, body?: unknown, token?: string) => {
  const res = await fetch(base + at, {
    method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const json: any = await res.json();
  return { status: res.status, message: json.message as string, data: json.data, raw: JSON.stringify(json) };
};
const signUp = async (name: string) => {
  const email = `${name}@example.com`;
  const r = await call('POST', '/auth/register', { role: 'student', displayName: name, username: name, email, password: 'long-enough-1', birthDate: '2000-01-01', agree: true });
  const code = [...mails].reverse().find((m) => m.includes(`To: ${email}`))?.match(/code is (\d{6})/)?.[1];
  const v = await call('POST', '/auth/verify-email', { verifyToken: r.data.verifyToken, code });
  return { token: v.data.token as string, id: v.data.user._id as string };
};
/** Adds, takes and submits a paper. `answer` gives what to send for a question, or nothing. */
const sit = async (token: string, id: string, answer: (q: any, i: number) => any) => {
  await call('POST', `/library/${id}`, {}, token);
  const { attemptId } = (await call('POST', `/exams/${id}/attempts`, {}, token)).data;
  const paper = (await call('GET', `/exams/attempts/${attemptId}`, undefined, token)).data;
  await Promise.all(paper.questions.map(async (q: any, i: number) => {
    const a = answer(q, i);
    if (a) assert.equal((await call('PUT', `/exams/attempts/${attemptId}/answers/${q._id}`, { rev: 10, ...a }, token)).status, 200);
  }));
  assert.equal((await call('POST', `/exams/attempts/${attemptId}/submit`, {}, token)).data.attemptId, attemptId);
  return { attemptId, paper, result: (await call('GET', `/exams/attempts/${attemptId}/result`, undefined, token)).data };
};
const raw = (at: string) => JSON.parse(JSON.stringify(require(path.resolve(__dirname, '../../../papers', at))));
const keyed = (q: any) => (q.type === 'NUMERIC' ? { text: q.answer.split(',')[0] } : { selected: q.answer.split(',') });
const flat = (paper: any) => paper.sections.flatMap((s: any) => s.questions);

let me: { token: string; id: string }, other: { token: string; id: string };

before(async () => {
  console.log = (...a) => void mails.push(a.join(' '));
  store = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d)).on('end', () => {
      const at = decodeURIComponent(req.url!).split('/documents/')[1];
      const say = (status: number, what: unknown) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(what));
      if (drops > 0) return void (drops--, req.socket.destroy());
      if (down) return say(503, { error: { message: 'down' } });
      if (req.method === 'PATCH') docs.set(at, JSON.parse(body));
      if (req.method === 'DELETE') docs.delete(at);
      if (req.method === 'GET' && !docs.has(at)) return say(404, { error: { message: `Document "projects/test/databases/(default)/documents/${at}" not found.` } });
      say(200, docs.get(at) ?? {});
    });
  }).listen(0);
  process.env.FIRESTORE_EMULATOR_HOST = `127.0.0.1:${(store.address() as any).port}`;
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 }, binary: { version: '7.0.14', os: { os: 'linux', dist: 'debian', release: '12' } as any } });
  await mongoose.connect(db.getUri('test'));
  const app = (await import('../app')).default;
  LibraryItem = (await import('../modules/library/models/LibraryItem')).default;
  LibraryAttempt = (await import('../modules/library/models/LibraryAttempt')).default;
  papers = await import('../modules/library/papers');
  upload = (await import('../scripts/uploadPapers')).upload;
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await upload(path.resolve(__dirname, '../../../papers'));
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as any).port}/api`;
  me = await signUp('reader');
  other = await signUp('second');
});
after(async () => {
  console.log = realLog;
  console.error = realError;
  server.close();
  store.close();
  await mongoose.disconnect();
  await db.stop();
});

test('a dropped connection is tried again', async () => {
  const { getDoc } = await import('../modules/library/firestore');
  drops = 2;
  assert.ok((await getDoc('papers/gate-da-2025'))?.json);
  drops = 3;
  await assert.rejects(getDoc('papers/gate-da-2025'), /No connection/);
  assert.equal(drops, 0);
  assert.equal(await getDoc('papers/none'), null);
});

test('uploading sends every paper once, and only what changed after that', async () => {
  const count = (kind: string) => [...docs.keys()].filter((k) => k.startsWith(kind)).length;
  assert.equal(count('papers/'), 270);
  assert.equal(count('pictures/'), 3176);
  assert.deepEqual(await upload(path.resolve(__dirname, '../../../papers')), { sent: 0, gone: 0 });
  for (const [at, d] of docs) assert.ok(JSON.stringify(d).length < 1_000_000, at);
});

test('the list needs a sign-in, and shows what a person has added', async () => {
  assert.equal((await call('GET', '/library')).status, 401);
  const of = async (token: string) => (await call('GET', '/library', undefined, token)).data.flatMap((e: any) => e.parts.flatMap((p: any) => p.papers));
  assert.equal((await of(me.token)).length, 270);
  const exams = (await call('GET', '/library', undefined, me.token)).data;
  assert.deepEqual(exams.map((e: any) => [e._id, e.parts.map((p: any) => [p.group, p.name].filter(Boolean).join(': '))]), [
    ['GATE', ['Computer Science', 'Data Science and AI', 'Electronics and Communication', 'Electrical', 'Mechanical', 'Civil']],
    ['UPSC', ['Prelims: General Studies 1', 'Prelims: CSAT', 'Mains: Essay', 'Mains: General Studies 1', 'Mains: General Studies 2', 'Mains: General Studies 3', 'Mains: General Studies 4', 'Mains: English', 'Mains: Hindi']]
  ]);
  assert.equal((await call('POST', '/library/gate-da-2025', {}, me.token)).status, 201);
  assert.equal((await call('POST', '/library/gate-da-2025', {}, me.token)).status, 201); // twice is once
  assert.deepEqual((await of(me.token)).filter((p: any) => p.added).map((p: any) => p._id), ['gate-da-2025']);
  assert.equal((await of(other.token)).filter((p: any) => p.added).length, 0);
  assert.equal((await call('POST', '/library/gate-da-1999', {}, me.token)).status, 404);
});

test('a paper is taken without its answers, and every official answer gets full marks', async () => {
  const p = raw('gate/da/2025.json'), qs = flat(p);
  const { attemptId, paper, result } = await sit(me.token, 'gate-da-2025', (_q, i) => (qs[i].cancelled ? null : keyed(qs[i])));
  // Exactly these fields, so nothing that gives an answer away can slip in.
  for (const q of paper.questions) assert.deepEqual(Object.keys(q).sort(), ['_id', 'image', 'label', 'marks', 'negativeMarks', 'options', 'partial', 'passageId', 'sectionId', 'text', 'type', 'wordLimit']);
  assert.equal(result.score, 100);
  assert.equal(result.max, 100);
  assert.equal(result.right, 65);
  assert.deepEqual([paper.title, result.title], Array(2).fill('GATE 2025 · Data Science and AI'));
  const solved = (await call('GET', `/exams/attempts/${attemptId}/solutions`, undefined, me.token)).data;
  assert.equal(solved.questions.filter((q: any) => q.state === 'right').length, 65);
  // It is small, and nobody else can read it.
  const stored = await LibraryAttempt.findById(attemptId.slice(4)).lean();
  assert.ok(mongoose.mongo.BSON.calculateObjectSize(stored) < 2500);
  for (const at of ['', '/result', '/solutions', '/evaluation', '/clock']) assert.equal((await call('GET', `/exams/attempts/${attemptId}${at}`, undefined, other.token)).status, 404);
  assert.equal((await call('PUT', `/exams/attempts/${attemptId}/answers/${paper.questions[0]._id}`, { selected: ['A'] }, me.token)).status, 409);
});

test('every paper opens, and its own key gives every mark it can', async () => {
  const { marksOf } = await import('../modules/library/library.service');
  for (const e of await papers.catalogue()) {
    const p = await papers.paperById(e.id);
    const all = marksOf(p, Object.fromEntries(p.questions.filter((q: any) => q.correctAnswer).map((q: any) => [q.at, { a: q.questionType === 'NUMERIC' ? q.correctAnswer.split(',')[0] : q.correctAnswer }])));
    const written = p.questions.some((q: any) => q.questionType === 'DESCRIPTIVE');
    assert.equal(all.wrong + all.partial, 0, e.id);
    if (!written) assert.equal(all.score, all.max, e.id);
    if (written || !all.unkeyed) {
      const out = p.questions.filter((q: any) => q.dropped).reduce((n: number, q: any) => n + q.marks, 0);
      assert.ok(Math.abs(all.max - (p.marks - out)) < 0.05, `${e.id}: ${all.max} of ${p.marks}`);
    }
  }
});

test('wrong answers cost marks; a second accepted answer and a dropped question are treated as the key says', async () => {
  const qs = flat(raw('upsc/prelims-csat/2014.json'));
  const two = qs.findIndex((q: any) => q.alsoAccepted), dropped = qs.findIndex((q: any) => q.cancelled);
  const bad = qs.findIndex((q: any) => q.answer && !q.alsoAccepted);
  const { attemptId, result } = await sit(me.token, 'upsc-prelims-csat-2014', (_q, i) =>
    (i === two ? { selected: [qs[two].alsoAccepted[0]] } : i === dropped ? { selected: ['A'] } : i === bad ? { selected: [['A', 'B', 'C', 'D'].find((k) => k !== qs[bad].answer)] } : null));
  assert.equal(result.right, 1);
  assert.equal(result.wrong, 1);
  assert.equal(result.score, Math.round((qs[two].marks - qs[bad].negativeMarks) * 100) / 100);
  assert.equal(result.max, 200 - 2.5 * qs.filter((q: any) => q.cancelled).length);
  const s = (await call('GET', `/exams/attempts/${attemptId}/solutions`, undefined, me.token)).data.questions;
  assert.equal(s[dropped].dropped, true);
  assert.deepEqual(s[two].also, qs[two].alsoAccepted.map((x: string) => [x]));
});

test('a paper without official answers is never marked wrong, nor practised', async () => {
  const { result } = await sit(other.token, 'gate-cse-2008', (q) => (q.options.length ? { selected: ['A'] } : null));
  assert.equal(result.wrong, 0);
  assert.equal(result.max, 0);
  assert.ok(result.unkeyed > 80);
  assert.equal(result.best, false);
  assert.equal((await call('GET', '/practice', undefined, other.token)).data.groups.length, 0);
});

test('written answers: the person marks them, and only the essays asked for count', async () => {
  const { attemptId, result } = await sit(other.token, 'upsc-mains-essay-2024', (_q, i) => ([0, 1, 5].includes(i) ? { text: `Essay ${i}` } : null));
  assert.equal(result.pending, 3);
  assert.equal(result.max, 250);
  assert.equal(result.skipped, 0);
  const list = (await call('GET', `/exams/attempts/${attemptId}/evaluation`, undefined, other.token)).data.answers;
  assert.equal(list.length, 3);
  for (const [i, marks] of [60, 80, 70].entries()) assert.equal((await call('PUT', `/exams/attempts/${attemptId}/evaluation/${list[i].questionId}`, { marks, feedback: 'fine' }, other.token)).status, 200);
  assert.equal((await call('PUT', `/exams/attempts/${attemptId}/evaluation/${list[0].questionId}`, { marks: 126 }, other.token)).status, 400);
  const now = (await call('GET', `/exams/attempts/${attemptId}/result`, undefined, other.token)).data;
  assert.equal(now.score, 150); // the better one of section A, and the one of section B
  assert.equal(now.pending, 0);
});

test('an older answer never replaces a newer one, and two taps start one attempt', async () => {
  const id = 'gate-cse-2024-set-1';
  assert.equal((await call('POST', `/exams/${id}/attempts`, {}, other.token)).status, 404); // not added yet
  await call('POST', `/library/${id}`, {}, other.token);
  const both = await Promise.all([1, 2, 3].map(() => call('POST', `/exams/${id}/attempts`, {}, other.token)));
  assert.equal(new Set(both.map((b) => b.data.attemptId)).size, 1);
  const at = `/exams/attempts/${both[0].data.attemptId}`;
  const q = (await call('GET', at, undefined, other.token)).data.questions[0];
  await call('PUT', `${at}/answers/${q._id}`, { selected: ['B'], rev: 20 }, other.token);
  assert.equal((await call('PUT', `${at}/answers/${q._id}`, { selected: ['C'], rev: 15 }, other.token)).status, 200);
  assert.equal((await call('PUT', `${at}/answers/gate-da-2025.0`, { selected: ['C'], rev: 30 }, other.token)).status, 404);
  assert.equal((await call('PUT', `${at}/answers/${id}.900`, { selected: ['C'], rev: 30 }, other.token)).status, 404);
  assert.deepEqual((await call('GET', at, undefined, other.token)).data.answers.map((a: any) => a.selected), [['B']]);
  // Time over: it closes by itself, with what was saved.
  await LibraryAttempt.updateOne({ _id: both[0].data.attemptId.slice(4) }, { scheduledEndTime: new Date(Date.now() - 60_000) });
  assert.equal((await call('PUT', `${at}/answers/${q._id}`, { selected: ['D'], rev: 40 }, other.token)).status, 409);
  assert.equal((await call('GET', at, undefined, other.token)).data.submitted, true);
  const mine = (await call('GET', '/exams/mine', undefined, other.token)).data.find((e: any) => e._id === id);
  assert.equal(mine.attempts, 1);
  assert.equal(mine.title, 'GATE 2024 Set 1 · Computer Science');
  assert.equal(mine.inProgress, null);
});

test('past papers are part of practice, revision, bookmarks, history and progress', async () => {
  const groups = (await call('GET', '/practice', undefined, me.token)).data.groups;
  assert.ok(groups.some((g: any) => g.subject === 'Machine Learning' || g.total > 5));
  const rev = (await call('GET', '/practice/revision', undefined, me.token)).data;
  const missed = rev.due.total;
  assert.ok(missed > 60); // the skipped ones of CSAT 2014
  const s = (await call('POST', '/practice/session', { questionId: rev.due.questions[0]._id }, me.token)).data.questions[0];
  const at = Number(s._id.split('.')[1]);
  const right = flat(raw('upsc/prelims-csat/2014.json'))[at].answer;
  const said = (await call('POST', '/practice/answers', { questionId: s._id, selected: [right] }, me.token)).data;
  assert.equal(said.state, 'right');
  assert.equal((await call('GET', '/practice/revision', undefined, me.token)).data.due.total, missed - 1);
  assert.equal((await call('PUT', `/practice/bookmarks/${s._id}`, { on: true }, me.token)).status, 200);
  assert.equal((await call('GET', '/practice/revision', undefined, me.token)).data.bookmarks.total, 1);
  assert.equal((await call('PUT', `/practice/bookmarks/${s._id}`, { on: true }, other.token)).status, 404); // they do not have this paper
  assert.equal((await call('GET', '/exams/attempts', undefined, me.token)).data.attempts.length, 2);
  assert.equal((await call('GET', '/practice/progress', undefined, me.token)).data.exams, 2);
  const session = (await call('POST', '/practice/session', { from: 'practice', count: 50 }, me.token)).data;
  for (const q of session.questions) if (q.passageId) assert.ok(session.passages.some((p: any) => p._id === q.passageId));
});

test('a copy is the person\'s own: changing it changes nothing for anyone else', async () => {
  const id = 'gate-da-2024', before = docs.get(`papers/${id}`).fields.json.stringValue;
  const made = (await call('POST', `/exams/${id}/copy`, {}, me.token)).data._id;
  const edit = (await call('GET', `/exams/${made}/edit`, undefined, me.token)).data;
  assert.equal(edit.questions.length, 65);
  const pic = edit.questions.find((q: any) => q.image);
  const changed = await call('PATCH', `/exams/${made}/questions/${pic._id}`, { type: pic.type, text: 'Mine now', image: 'keep', marks: 1, correct: pic.correct, options: pic.options.map((o: any) => ({ text: o.text, image: o.image ? o.key : undefined })) }, me.token);
  assert.equal(changed.status, 200, changed.raw);
  assert.match(changed.data.image.url, /^\/library\/pictures\/gate-da-2024\//);
  assert.equal((await call('GET', `/exams/${made}/edit`, undefined, other.token)).status, 404);
  assert.equal(docs.get(`papers/${id}`).fields.json.stringValue, before);
  assert.ok(!JSON.stringify((await papers.paperById(id)).questions).includes('Mine now'));
  assert.equal((await call('DELETE', `/exams/${made}`, undefined, me.token)).status, 200);
});

test('pictures come from the server, and only those that are in a paper', async () => {
  const p = await papers.paperById('gate-da-2024');
  const { pictureOut } = await import('../utils/cloudinary');
  const at = pictureOut(p.questions.find((q: any) => q.image).image)!.url;
  const res = await fetch(base + at);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.equal(res.headers.get('cross-origin-resource-policy'), 'cross-origin');
  assert.equal(Buffer.from(await res.arrayBuffer()).subarray(1, 4).toString(), 'PNG');
  assert.equal((await fetch(`${base}/library/pictures/gate-da-2024/..%2f..%2fREADME.md`)).status, 404);
  assert.equal((await fetch(`${base}/library/pictures/gate-da-2024/none.png`)).status, 404);
});

test('a corrected answer in a paper marks old attempts again', async () => {
  const id = 'gate-da-2025', at = `papers/${id}`, saved = docs.get(at), list = docs.get('library/catalogue');
  const p = JSON.parse(saved.fields.json.stringValue), q = p.sections[0].questions[0];
  q.answer = q.answer === 'A' ? 'B' : 'A';
  docs.set(at, { fields: { json: { stringValue: JSON.stringify(p) } } });
  docs.set('library/catalogue', { fields: { json: { stringValue: JSON.stringify(JSON.parse(list.fields.json.stringValue).map((e: any) => (e.id === id ? { ...e, hash: 'new' } : e))) } } });
  papers.forgetPapers();
  const last = (await call('GET', `/exams/${id}/attempts`, undefined, me.token)).data.attempts[0];
  const now = (await call('GET', `/exams/attempts/${last.attemptId}/result`, undefined, me.token)).data;
  assert.equal(now.wrong, 1);
  assert.ok(now.score < 100);
  docs.set(at, saved);
  docs.set('library/catalogue', list);
  papers.forgetPapers();
});

test('when Firestore cannot be reached, everything else goes on and nothing is lost', async () => {
  const { attemptId } = (await call('POST', '/exams/gate-da-2025/attempts', {}, me.token)).data;
  console.error = () => {};
  down = true;
  papers.forgetPapers();
  assert.equal((await call('GET', '/library', undefined, me.token)).status, 503);
  assert.equal((await call('GET', '/practice', undefined, me.token)).status, 200);
  assert.ok((await call('GET', '/exams/mine', undefined, me.token)).data.some((e: any) => e.library));
  assert.equal((await call('POST', `/exams/attempts/${attemptId}/submit`, {}, me.token)).status, 200);
  assert.equal((await call('GET', `/exams/attempts/${attemptId}/result`, undefined, me.token)).status, 503);
  down = false;
  console.error = realError;
  assert.equal((await call('GET', `/exams/attempts/${attemptId}/result`, undefined, me.token)).data.score, 0);
});

test('taking a paper off the list removes only that person\'s attempts', async () => {
  await sit(other.token, 'gate-da-2025', () => null);
  assert.equal((await call('DELETE', '/exams/gate-da-2025', undefined, me.token)).status, 200);
  assert.equal(await LibraryAttempt.countDocuments({ userId: me.id, paperId: 'gate-da-2025' }), 0);
  assert.equal(await LibraryItem.countDocuments({ userId: me.id, paperId: 'gate-da-2025' }), 0);
  assert.equal(await LibraryAttempt.countDocuments({ userId: other.id, paperId: 'gate-da-2025' }), 1);
  const { Library } = await import('../modules/library/library.service');
  await Library.forget(other.id);
  assert.equal(await LibraryAttempt.countDocuments({ userId: other.id }), 0);
});
