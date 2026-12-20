import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';

process.env.JWT_SECRET = 'test-secret';
process.env.ENCRYPTION_KEY = 'ab'.repeat(32);
process.env.NODE_ENV = 'development';
process.env.BREVO_API_KEY = '';
process.env.MAIL_FROM = '';
for (const k of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) process.env[k] = 'test';

import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';
import { readPaper } from '../modules/exam/import/paper-reader';

let db: MongoMemoryReplSet, server: http.Server, base = '';
const mails: string[] = [];
const realLog = console.log;

const call = async (method: string, url: string, body?: unknown, token?: string) => {
  const form = body instanceof FormData;
  const res = await fetch(base + url, {
    method, headers: { ...(form ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: form ? body : body === undefined ? undefined : JSON.stringify(body)
  });
  const json: any = await res.json();
  return { status: res.status, message: json.message as string, data: json.data };
};
const signUp = async (name: string) => {
  const email = `${name}@example.com`;
  const r = await call('POST', '/auth/register', { role: 'student', displayName: name, username: name, email, password: 'long-enough-1', birthDate: '2000-01-01', agree: true });
  const code = [...mails].reverse().find((m) => m.includes(`To: ${email}`))?.match(/code is (\d{6})/)?.[1];
  return (await call('POST', '/auth/verify-email', { verifyToken: r.data.verifyToken, code })).data.token as string;
};
const send = (file: string, token?: string, type = 'application/pdf') => {
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(path.join(__dirname, 'papers', file))], { type }), file);
  return call('POST', '/exams/import', form, token);
};

before(async () => {
  console.log = (...a) => void mails.push(a.join(' '));
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 }, binary: { version: '7.0.14', os: { os: 'linux', dist: 'debian', release: '12' } as any } });
  await mongoose.connect(db.getUri('test'));
  const app = (await import('../app')).default;
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as any).port}/api`;
});
after(async () => {
  server.close();
  await mongoose.disconnect();
  await db.stop();
  console.log = realLog;
});

const read = (text: string) => readPaper(text.trim().split('\n').map((t) => ({ text: t.trim().replace(/ {3,}/g, '\t'), page: 1, indent: t.match(/^ */)![0].length * 6, size: 11 })));
const all = (text: string) => read(text).sections.flatMap((s) => s.questions);

test('numbered statements and cover instructions are not questions', () => {
  const q = all(`Instructions
1. Do not open the booklet.
2. All items carry equal marks.
1. Consider the following statements:
1. The first one.
2. The second one.
Which are correct?
(a) 1 only
(b) 2 only
(c) Both 1 and 2
(d) Neither
2. What is it?
(a) Salt   (b) Both (a) and (c)   (c) Tea   (d) Milk
3. And this?
(a) One (b) Two (c) Three (d) Four
1. (c)   2. (b)   3. (d)   4. (a)`);
  assert.deepEqual(q.map((x) => [x.number, x.options.length, x.correct.join()]), [[1, 4, 'C'], [2, 4, 'B'], [3, 4, 'D']]);
  assert.match(q[0].text, /^Consider[^]*\n1\. The first one\.\n2\. The second/);
  assert.equal(q[1].options[1], 'Both (a) and (c)');
});

test('written parts, marks, passages and a missing number', () => {
  const p = read(`Time: 1 hour 30 minutes
SECTION A
1. (a) Explain heat.
(b) State its unit. [5]
Directions (Q. 2-4): Read the passage.
A plant bends to light.
2. Name the movement. (2 marks)
4. Name the hormone shown in the figure below. (3 marks)`);
  const q = p.sections.flatMap((s) => s.questions);
  assert.equal(p.durationMinutes, 90);
  assert.deepEqual(q.map((x) => [x.number, x.type, x.marks]), [[1, 'DESCRIPTIVE', 5], [2, 'DESCRIPTIVE', 2], [4, 'DESCRIPTIVE', 3]]);
  assert.doesNotMatch(q[0].text, /plant/);
  assert.match(q[2].text, /A plant bends to light/);
  assert.deepEqual([...q[2].doubts].sort(), ['figure', 'number']);
});

test('inline answers; an answer that is not an option is left out', () => {
  const q = all(`1. Pick two.
A) Red B) Blue C) Green D) Pink
Answer: A, C
Explanation: Because.
2. Pick one.
A) Red B) Blue C) Green D) Pink
Ans: Blue
3. Pick one.
A) Red B) Blue C) Green D) Pink
Ans: F`);
  assert.deepEqual(q.map((x) => [x.type, x.correct.join()]), [['MULTIPLE_CORRECT', 'A,C'], ['SINGLE_CORRECT', 'B'], ['SINGLE_CORRECT', '']]);
  assert.equal(q[0].explanation, 'Because.');
});

test('a PDF becomes a private draft', async () => {
  const token = await signUp('tess');
  const other = await signUp('otto');
  const r = await send('two-columns-key-table.pdf', token);
  assert.equal(r.status, 201, r.message);
  const exam = (await call('GET', `/exams/${r.data._id}/edit`, undefined, token)).data;
  assert.equal(exam.status, 'draft');
  assert.equal(exam.totalQuestions, 50);
  assert.equal(exam.totalMarks, 100);
  assert.deepEqual(exam.sections.map((s: any) => s.title), ['General Awareness', 'Quantitative Aptitude']);
  assert.ok(exam.questions.every((q: any) => q.correct.length === 1 && q.negativeMarks === 0.5 && q.options.length === 4));
  assert.equal((await call('GET', `/exams/${r.data._id}/edit`, undefined, other)).status, 404);
  assert.equal((await call('POST', `/exams/${r.data._id}/publish`, { audience: 'me' }, token)).status, 200);
});

test('raised digits, solutions and doubts', async () => {
  const token = await signUp('theo');
  const r = await send('sections-solutions.pdf', token);
  const { questions } = (await call('GET', `/exams/${r.data._id}/edit`, undefined, token)).data;
  assert.match(questions[0].text, /5 m\/s² from rest/);
  assert.match(questions[11].text, /H₂O and 10⁻³ mol/);
  assert.match(questions[0].explanation, /^Using v = u \+ at/);
  assert.deepEqual(questions[0].doubts, ['figure']);
  const ok = await call('PUT', `/exams/${r.data._id}/questions/${questions[0]._id}/check`, { checked: true }, token);
  assert.deepEqual(ok.data.doubts, []);
});

test('without a key it cannot be published until every answer is chosen', async () => {
  const token = await signUp('olga');
  const other = await signUp('sid');
  const id = (await send('no-key.pdf', token)).data._id;
  const { questions } = (await call('GET', `/exams/${id}/edit`, undefined, token)).data;
  assert.equal(questions.length, 12);
  assert.ok(questions.every((q: any) => !q.correct.length));
  const no = await call('POST', `/exams/${id}/publish`, { audience: 'me' }, token);
  assert.deepEqual([no.status, no.message], [400, '12 questions have no right answer yet.']);
  const check = (q: any, body: unknown, who = token) => call('PUT', `/exams/${id}/questions/${q._id}/check`, body, who);
  assert.equal((await check(questions[0], { correct: ['H'] })).status, 400);
  assert.equal((await check(questions[0], { correct: ['A', 'B'] })).status, 400);
  assert.equal((await check(questions[0], { correct: ['A'] }, other)).status, 404);
  for (const q of questions) assert.equal((await check(q, { correct: ['B'] })).status, 200);
  assert.equal((await call('PUT', `/exams/${id}/marks`, { marks: 2, negativeMarks: 3 }, token)).status, 400);
  assert.equal((await call('PUT', `/exams/${id}/marks`, { marks: 2, negativeMarks: 0.5 }, token)).status, 200);
  assert.equal((await call('GET', `/exams/${id}/edit`, undefined, token)).data.totalMarks, 24);
  assert.equal((await call('POST', `/exams/${id}/publish`, { audience: 'me' }, token)).status, 200);
  assert.equal((await check(questions[0], { correct: ['A'] })).status, 400);
});

test('what cannot be read is refused, and leaves nothing behind', async () => {
  const token = await signUp('sky');
  assert.equal((await send('scan.pdf')).status, 401);
  const scan = await send('scan.pdf', token);
  assert.equal(scan.status, 422);
  assert.match(scan.message, /no printed text/);
  assert.equal((await send('scan.pdf', token, 'text/plain')).status, 400);
  const fake = new FormData();
  fake.append('file', new Blob(['hello'], { type: 'application/pdf' }), 'x.pdf');
  assert.equal((await call('POST', '/exams/import', fake, token)).status, 400);
  assert.equal((await call('POST', '/exams/import', new FormData(), token)).status, 400);
  assert.deepEqual((await call('GET', '/exams/mine', undefined, token)).data, []);
});
