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
const signUp = async (name: string, role = 'student', more: object = {}) => {
  const email = `${name}@example.com`;
  const r = await call('POST', '/auth/register', { role, displayName: name, username: name, email, password: PASSWORD, birthDate: '2000-01-01', agree: true, ...more });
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


import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const q = (sectionId: string, text: string) => ({ sectionId, type: 'SINGLE_CORRECT', text, options: ['3', '4'], correct: ['B'], marks: 2, negativeMarks: 0 });
const exam = async (token: string) => {
  const id = (await call('POST', '/exams', { title: 'Mock' }, token)).data._id as string;
  const section = (await call('GET', `/exams/${id}/edit`, undefined, token)).data.sections[0]._id;
  const questions = [];
  for (const t of ['One?', 'Two?']) questions.push((await call('POST', `/exams/${id}/questions`, q(section, t), token)).data._id as string);
  assert.equal((await call('POST', `/exams/${id}/publish`, {}, token)).status, 200);
  return { id, questions };
};

test('starting twice at once gives one attempt', async () => {
  const Attempt = (await import('../modules/exam/models/ExamAttempt')).default;
  const Exam = (await import('../modules/exam/models/Exam')).default;
  const Institution = (await import('../models/Institution')).default;
  const Member = (await import('../models/InstitutionMember')).default;
  const t = await signUp('rita', 'teacher'), s = await signUp('rob');
  const many = async (id: string, token: string) => Promise.all(Array.from({ length: 12 }, () => call('POST', `/exams/${id}/attempts`, {}, token)));

  const own = await exam(t.token);
  let got = await many(own.id, t.token);
  assert.deepEqual([got.map((r) => r.status).filter((x) => x !== 201).length, new Set(got.map((r) => r.data.attemptId)).size, await Attempt.countDocuments({ examId: own.id })], [0, 1, 1]);
  // Submitted, a private exam may be taken again.
  await call('POST', `/exams/attempts/${got[0].data.attemptId}/submit`, {}, t.token);
  assert.equal((await call('POST', `/exams/${own.id}/attempts`, {}, t.token)).status, 201);

  const place: any = await Institution.create({ name: 'Elm', institutionType: 'School', slug: 'elm', ownerId: t.id, status: 'Active' });
  await Member.create([{ institutionId: place._id, userId: t.id, role: 'Owner' }, { institutionId: place._id, userId: s.id, role: 'Student' }]);
  const shared = await exam(t.token);
  await Exam.updateOne({ _id: shared.id }, { visibility: 'institution', institutionId: place._id });
  got = await many(shared.id, s.token);
  assert.deepEqual([new Set(got.map((r) => r.data?.attemptId)).size, await Attempt.countDocuments({ examId: shared.id })], [1, 1]);
  await call('POST', `/exams/attempts/${got[0].data.attemptId}/submit`, {}, s.token);
  assert.equal((await call('POST', `/exams/${shared.id}/attempts`, {}, s.token)).status, 400, 'an institution’s exam once only');
  // The database says so itself.
  await assert.rejects(Attempt.create({ userId: s.id, examId: shared.id, sessionType: 'INSTITUTION', scheduledEndTime: new Date() }), /E11000/);
});

test('answers: an older one arriving late does not win, and one stored while submitting is marked', async () => {
  const s = await signUp('rani', 'teacher');
  const e = await exam(s.token);
  const a = (await call('POST', `/exams/${e.id}/attempts`, {}, s.token)).data.attemptId;
  const put = (question: string, selected: string[], rev?: number) => call('PUT', `/exams/attempts/${a}/answers/${question}`, { selected, rev }, s.token);
  const now = Date.now();
  assert.equal((await put(e.questions[0], ['B'], now + 5)).data.saved, true);
  assert.equal((await put(e.questions[0], ['A'], now)).data.saved, true, 'an old one is answered, not refused');
  const stored = async () => (await call('GET', `/exams/attempts/${a}`, undefined, s.token)).data.answers;
  assert.deepEqual((await stored()).map((x: any) => [x.selected, x.rev]), [[['B'], now + 5]]);
  // Twenty at once, in any order: the newest is what stays.
  await Promise.all(Array.from({ length: 20 }, (_, i) => put(e.questions[1], [i === 19 ? 'B' : 'A'], now + i)));
  assert.deepEqual((await stored()).find((x: any) => x.questionId === e.questions[1]).selected, ['B']);
  assert.equal((await call('POST', `/exams/attempts/${a}/submit`, {}, s.token)).status, 200);
  assert.equal((await call('GET', `/exams/attempts/${a}/result`, undefined, s.token)).data.score, 4);
  assert.equal((await put(e.questions[0], ['A'], now + 99)).status, 409);

  // Whatever is confirmed as saved counts, even when the submit races it.
  for (let i = 0; i < 8; i++) {
    const x = (await call('POST', `/exams/${e.id}/attempts`, {}, s.token)).data.attemptId;
    const [saved] = await Promise.all([
      call('PUT', `/exams/attempts/${x}/answers/${e.questions[0]}`, { selected: ['B'], rev: now }, s.token), call('POST', `/exams/attempts/${x}/submit`, {}, s.token)
    ]);
    assert.equal((await call('GET', `/exams/attempts/${x}/result`, undefined, s.token)).data.score, saved.status === 200 ? 2 : 0);
  }
  // A result that was never worked out is worked out when it is asked for.
  const Result = (await import('../modules/exam/models/ExamResult')).default;
  await Result.deleteOne({ attemptId: a });
  assert.equal((await call('GET', `/exams/attempts/${a}/result`, undefined, s.token)).data.score, 4);
});

test('asking to join twice at once makes one request', async () => {
  const Request = (await import('../models/InstitutionJoinRequest')).default;
  const Institution = (await import('../models/Institution')).default;
  const o = await signUp('omar', 'teacher'), s = await signUp('sana');
  await Institution.create({ name: 'Ash', institutionType: 'School', slug: 'ash', ownerId: o.id, status: 'Active', studentJoinCode: 'ASHST234', teacherJoinCode: 'ASHTE234' });
  const all = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/institutions/join', { joinCode: 'ASHST234' }, s.token)));
  assert.deepEqual([all.filter((r) => r.status === 201).length, all.filter((r) => r.status === 400).length, await Request.countDocuments({ user: s.id })], [1, 7, 1]);
});

test('one Wi-Fi: one person using up their requests does not stop the others, or anyone’s exam', async () => {
  const x = await signUp('xena', 'teacher'), y = await signUp('yuri');
  const e = await exam(x.token);
  const a = (await call('POST', `/exams/${e.id}/attempts`, {}, x.token)).data.attemptId;
  let refused = 0;
  for (let i = 0; i < 32; i++) refused += (await Promise.all(Array.from({ length: 50 }, () => call('GET', '/app/status', undefined, x.token)))).filter((r) => r.status === 429).length;
  assert.ok(refused > 0, 'there is a limit');
  assert.equal((await call('GET', '/app/status', undefined, y.token)).status, 200);
  assert.equal((await call('GET', '/app/status')).status, 200);
  assert.equal((await call('PUT', `/exams/attempts/${a}/answers/${e.questions[0]}`, { selected: ['B'], rev: 1 }, x.token)).status, 200);
  // A made-up token does not get a count of its own.
  const fake = await fetch(`${base}/app/status`, { headers: { authorization: 'Bearer made.up.token' } });
  assert.equal(fake.headers.get('ratelimit-limit'), '3000');
});

test('a class of 120 signs in from one address; a guesser is stopped', async () => {
  const u = await signUp('zoe');
  const ok = [];
  for (let i = 0; i < 12; i++) ok.push(...(await Promise.all(Array.from({ length: 10 }, () => call('POST', '/auth/login', { identifier: u.email, password: PASSWORD })))).map((r) => r.status));
  assert.deepEqual([...new Set(ok)], [200]);
  const bad = [];
  for (let i = 0; i < 14; i++) bad.push((await call('POST', '/auth/login', { identifier: 'zoe', password: 'nope-nope-1' })).status);
  assert.equal(bad.at(-1), 429);
});

test('what is too big is refused before anything reads it', async () => {
  const r = await call('POST', '/auth/login', { identifier: 'x'.repeat(300_000), password: 'x' });
  assert.deepEqual([r.status, r.message], [413, 'That is too big to send.']);
  // The longest written answer, in Hindi, still fits.
  const s = await signUp('hari', 'teacher');
  const id = (await call('POST', '/exams', { title: 'Essay' }, s.token)).data._id;
  const section = (await call('GET', `/exams/${id}/edit`, undefined, s.token)).data.sections[0]._id;
  const question = (await call('POST', `/exams/${id}/questions`, { sectionId: section, type: 'DESCRIPTIVE', text: 'Write.', marks: 10, modelAnswer: 'क'.repeat(10000) }, s.token)).data._id;
  await call('POST', `/exams/${id}/publish`, {}, s.token);
  const a = (await call('POST', `/exams/${id}/attempts`, {}, s.token)).data.attemptId;
  assert.equal((await call('PUT', `/exams/attempts/${a}/answers/${question}`, { text: 'क'.repeat(20000), rev: 1 }, s.token)).status, 200);
  assert.equal((await call('GET', `/exams/attempts/${a}`, undefined, s.token)).data.answers[0].text.length, 20000);
});

test('the server does not start half set up, or on the live database from a desk', () => {
  const good = { JWT_SECRET: 'x', ENCRYPTION_KEY: 'ab'.repeat(32), MONGO_URI: 'mongodb+srv://u:p@live.example.net/real', NODE_ENV: 'development', DB_NAME: 'dev', RENDER: '' };
  const run = (change: object) => {
    const r = spawnSync(process.execPath, ['-r', 'ts-node/register/transpile-only', '-e', "const d=require('./src/config/env').database();console.log(d.name||'from the address')"],
      { cwd: path.join(__dirname, '../..'), env: { PATH: process.env.PATH, ...good, ...change } as any, encoding: 'utf8' });
    return r.status === 0 ? r.stdout.trim() : `refused: ${r.stderr.match(/(\w+) is (missing|not right)/)?.[1]}`;
  };
  assert.deepEqual(
    [{}, { ENCRYPTION_KEY: '' }, { ENCRYPTION_KEY: 'short' }, { JWT_SECRET: '' }, { MONGO_URI: '' }, { DB_NAME: '' }, { DB_NAME: '', NODE_ENV: 'production' }, { DB_NAME: '', RENDER: 'true' }, { DB_NAME: '', MONGO_URI: 'mongodb://127.0.0.1:27017/x' }].map(run),
    ['dev', 'refused: ENCRYPTION_KEY', 'refused: ENCRYPTION_KEY', 'refused: JWT_SECRET', 'refused: MONGO_URI', 'refused: DB_NAME', 'from the address', 'from the address', 'from the address']
  );
});

test('a backup comes back the same, and a damaged or misdirected one is refused', async () => {
  const { backup, check, prune, restore } = await import('../scripts/backup.lib');
  const { prepareDatabase } = await import('../config/db');
  const client: any = mongoose.connection.getClient();
  const from: any = mongoose.connection.db;
  const { Long, Decimal128, Binary } = mongoose.mongo;
  await from.collection('odd names/ü').insertOne({ long: Long.fromString('9007199254740993'), dec: Decimal128.fromString('1.10'), bin: new Binary(Buffer.from([0, 1, 2])), date: new Date(5), no: null, nested: [{ a: 1.5 }], int: 3 });
  const root = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mindoviaa-')), 'backups');
  const { folder } = await backup(client, from, root);
  assert.equal(fs.statSync(root).mode & 0o777, 0o700);
  const to = client.db('restored');
  await restore(folder, to);
  const all = async (db: any) => {
    const out: Record<string, unknown> = {};
    for (const c of (await db.listCollections().toArray()).map((x: any) => x.name).sort()) {
      out[c] = [(await db.collection(c).find({}, { raw: true }).sort({ _id: 1 }).toArray()).map((b: Buffer) => b.toString('hex')),
        (await db.collection(c).indexes()).map((i: any) => JSON.stringify(i)).sort()];
    }
    return out;
  };
  const [was, is] = [await all(from), await all(to)];
  assert.ok(Object.keys(was).length > 15 && (was.users as any)[0].length > 5);
  assert.deepEqual(is, was);
  await assert.rejects(restore(folder, to), /is not empty/);
  // The app's own indexes are already right on it.
  assert.deepEqual(await prepareDatabase(), []);

  const file = path.join(folder, 'users.bson.gz');
  const good = fs.readFileSync(file);
  fs.writeFileSync(file, (await import('node:zlib')).gzipSync(Buffer.from('rubbish that is not documents')));
  assert.throws(() => check(folder), /damaged/);
  fs.writeFileSync(file, good);
  fs.rmSync(path.join(folder, 'manifest.json'));
  await assert.rejects(restore(folder, client.db('other')), /not a complete backup/);
  for (let i = 0; i < 3; i++) await backup(client, to, root);
  fs.mkdirSync(path.join(root, 'restored-notes'));
  assert.equal(prune(root, 'restored', 2), 1);
  assert.deepEqual(fs.readdirSync(root).length, 4);
  fs.rmSync(path.dirname(root), { recursive: true });
});
