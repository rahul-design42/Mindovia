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

test('a platform admin sees everything inside every space, and changes nothing there', async () => {
  const { id, owner, tea, s1, s2, out } = await setUp();
  const admin = await signUp('ada');
  await User.updateOne({ _id: admin.id }, { globalRole: 'Platform Admin' });
  const get = async (at: string, who: { token: string }) => call('GET', at, undefined, who.token);

  // Something of every kind.
  const cls = (await call('POST', '/classes', { institutionId: id, name: 'Physics', joining: 'code' }, tea.token)).data._id;
  await call('PUT', `/classes/${cls}/students`, { studentIds: [s1.id, s2.id] }, tea.token);
  const mat = (await call('POST', '/materials', { classId: cls, title: 'Waves', text: 'Read this' }, tea.token)).data._id;
  const hw = (await call('POST', '/homework', { classId: cls, title: 'Sums', instructions: 'Do', dueAt: new Date(Date.now() + 86400_000), maxMarks: 10 }, tea.token)).data._id;
  assert.equal(await st('PUT', `/homework/${hw}/submission`, { text: 'My work' }, s1), 200);
  const notice = (await call('POST', '/announcements', { institutionId: id, title: 'Hello', message: 'All' }, owner.token)).data._id;
  const event = (await call('POST', `/institutions/${id}/calendar`, { title: 'Trip', eventType: 'Notice', date: new Date(Date.now() + 86400_000) }, owner.token)).data._id;
  const day = new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
  assert.equal(await st('PUT', `/attendance/class/${cls}`, { day, subjectId: '', rev: 0, marks: { [s1.id]: 'A' } }, tea), 200);
  assert.equal(await st('POST', `/fees/class/${cls}/plans`, { title: 'Term', parts: [{ title: 'One', amount: 50000, dueOn: day }] }, owner), 200);
  assert.equal(await st('POST', `/fees/space/${id}/payments`, { studentId: s1.id, amount: 20000, method: 'cash', paidOn: day }, owner), 200);
  const pay = (await get(`/fees/space/${id}/students/${s1.id}`, owner)).data.payments[0]._id;
  const exam = (await call('POST', '/exams', { title: 'Test', durationMinutes: 30 }, tea.token)).data._id;
  const section = (await get(`/exams/${exam}/edit`, tea)).data.sections[0]._id;
  for (const q of [{ type: 'SINGLE_CORRECT', text: 'One?', marks: 2, options: [{ text: 'a' }, { text: 'b' }], correct: ['A'] }, { type: 'DESCRIPTIVE', text: 'Why?', marks: 5 }]) {
    const r = await call('POST', `/exams/${exam}/questions`, { sectionId: section, ...q }, tea.token);
    assert.equal(r.status, 201, r.raw);
  }
  const published = await call('POST', `/exams/${exam}/publish`, { audience: 'institution', institutionId: id }, tea.token);
  assert.equal(published.status, 200, published.raw);
  const attempt = (await call('POST', `/exams/${exam}/attempts`, {}, s1.token)).data.attemptId;
  const paper = (await get(`/exams/attempts/${attempt}`, s1)).data;
  const written = paper.questions.find((q: any) => q.type === 'DESCRIPTIVE')._id;
  await call('PUT', `/exams/attempts/${attempt}/answers/${written}`, { text: 'Because', rev: 1 }, s1.token);
  await call('POST', `/exams/attempts/${attempt}/submit`, {}, s1.token);

  const pages = [
    `/learning/space/${id}`, `/institutions/${id}/members`, `/institutions/${id}/members/${s1.id}`, `/institutions/${id}/requests`, `/institutions/${id}/roles`,
    `/institutions/${id}/calendar`, `/institutions/${id}/dashboard`, `/announcements?institutionId=${id}`, `/classes?institutionId=${id}`, `/classes/${cls}`,
    `/materials?institutionId=${id}`, `/materials/${mat}`, `/homework?institutionId=${id}`, `/homework/${hw}`, `/homework/${hw}/submissions/${s1.id}`,
    `/attendance/space/${id}`, `/attendance/class/${cls}`, `/attendance/class/${cls}/report`, `/attendance/space/${id}/record?student=${s1.id}`,
    `/fees/space/${id}`, `/fees/class/${cls}`, `/fees/space/${id}/students/${s1.id}`, `/fees/payments/${pay}`,
    `/exams/space/${id}`, `/exams/${exam}`, `/exams/${exam}/edit`, `/exams/${exam}/submissions`, `/exams/${exam}/analysis`,
    `/exams/attempts/${attempt}/result`, `/exams/attempts/${attempt}/solutions`
  ];
  const Institution = (await import('../models/Institution')).default;
  for (const status of ['Active', 'Pending Approval', 'Suspended', 'Closed']) {
    await Institution.updateOne({ _id: id }, { status, 'settings.visibility': 'Private' });
    for (const p of pages) {
      const r = await get(p, admin);
      assert.equal(r.status, 200, `${status} ${p}: ${r.raw}`);
      assert.equal(JSON.parse(r.raw).viewing, true, p);
      const no = await get(p, out);
      assert.ok([403, 404].includes(no.status), `${p} for an outsider: ${no.status}`);
    }
  }
  await Institution.updateOne({ _id: id }, { status: 'Active' });

  // What they see is all there is, and none of it says it can be changed.
  const space = (await get(`/learning/space/${id}`, admin)).data;
  assert.equal(space.myRole, null);
  assert.equal(space.studentJoinCode, 'OAKST123');
  const seen = (await get(`/classes/${cls}`, admin)).data;
  assert.deepEqual([seen.manages, seen.admin, seen.students.length, !!seen.classCode], [false, false, 2, true]);
  assert.equal((await get(`/homework/${hw}`, admin)).data.teaches, false);
  assert.equal((await get(`/homework/${hw}/submissions/${s1.id}`, admin)).data.submission.text, 'My work');
  assert.equal((await get(`/attendance/class/${cls}`, admin)).data.canSave, false);
  assert.equal((await get(`/exams/attempts/${attempt}/result`, admin)).data.canMark, false);
  const member = (await get(`/institutions/${id}/members/${s1.id}`, admin)).data;
  assert.deepEqual(member.can, { remove: false, admin: false, role: false, attendance: true, fees: true });
  assert.equal((await get(`/announcements?institutionId=${id}`, admin)).data[0].mine, false);
  assert.equal((await get(`/institutions/${id}/profile`, admin)).data.my.canJoin, false);

  // Every way of changing something is refused.
  const writes: [string, string, unknown][] = [
    ['PATCH', `/institutions/${id}`, { name: 'X' }], ['PATCH', `/institutions/${id}/settings`, { visibility: 'Public' }],
    ['POST', `/institutions/${id}/roles`, { name: 'Boss', permissions: [] }], ['DELETE', `/institutions/${id}/members/${s1.id}`, undefined],
    ['POST', `/institutions/${id}/calendar`, { title: 'X', eventType: 'Notice', date: new Date() }], ['DELETE', `/institutions/${id}/calendar/${event}`, undefined],
    ['POST', '/classes', { institutionId: id, name: 'X' }], ['PATCH', `/classes/${cls}`, { name: 'X' }], ['PUT', `/classes/${cls}/students`, { studentIds: [] }], ['DELETE', `/classes/${cls}`, undefined],
    ['POST', '/announcements', { institutionId: id, title: 'X', message: 'X' }], ['DELETE', `/announcements/${notice}`, undefined],
    ['POST', '/materials', { classId: cls, title: 'X', text: 'X' }], ['DELETE', `/materials/${mat}`, undefined],
    ['PATCH', `/homework/${hw}`, { title: 'X' }], ['DELETE', `/homework/${hw}`, undefined], ['PUT', `/homework/${hw}/submissions/${s1.id}/check`, { marks: 1 }],
    ['PUT', `/attendance/class/${cls}`, { day, subjectId: '', rev: 1, marks: {} }], ['PUT', `/attendance/space/${id}/rules`, { low: 1 }],
    ['PUT', `/fees/space/${id}/account`, { upiId: 'a@b', payee: 'X' }], ['POST', `/fees/space/${id}/payments`, { studentId: s1.id, amount: 1, method: 'cash', paidOn: day }],
    ['POST', `/fees/payments/${pay}/decision`, { action: 'cancel', reason: 'X' }],
    ['POST', `/exams/${exam}/attempts`, {}], ['POST', `/exams/${exam}/close`, {}], ['POST', `/exams/${exam}/release`, {}],
    ['PUT', `/exams/attempts/${attempt}/evaluation/${written}`, { marks: 1 }], ['PUT', `/exams/${exam}/questions/${paper.questions[0]._id}/key`, { cancelled: true }]
  ];
  for (const [m, p, b] of writes) {
    const got = await st(m, p, b, admin);
    assert.ok([403, 404].includes(got), `${m} ${p}: ${got}`);
  }

  // Their list tells institutions from teachers on their own, and private from public.
  await Institution.create({ name: 'Uma Classes', institutionType: 'Solo teacher', slug: 'uma', ownerId: out.id, status: 'Active', studentJoinCode: 'UMAST123', teacherJoinCode: 'UMATE123' });
  const list = async (kind: string) => (await get(`/admin/institutions?kind=${kind}`, admin)).data.institutions.map((i: any) => [i.name, i.private]);
  assert.deepEqual(await list('institution'), [['Oak School', true]]);
  assert.deepEqual(await list('solo'), [['Uma Classes', false]]);
});
