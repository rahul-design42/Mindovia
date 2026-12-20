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

let Member: any, Class: any, Payment: any, Due: any, Account: any, Place: any;
type Who = { token: string; id: string };
const setUp = async () => {
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
  mails.length = 0;
  Place = (await import('../models/Institution')).default;
  Member = (await import('../models/InstitutionMember')).default;
  Class = (await import('../models/Class')).default;
  ({ FeePayment: Payment, FeeDue: Due, FeeAccount: Account } = await import('../models/Fees'));
  const [olga, tara, off, ana, bob, cid] = (await Promise.all([signUp('olga', 'teacher'), signUp('tara', 'teacher'), signUp('office', 'teacher'), signUp('ana'), signUp('bob'), signUp('cid')])) as [Who, Who, Who, Who, Who, Who];
  const place = await Place.create({ name: 'Oak <School>', city: 'Pune', institutionType: 'School', slug: 'oak', ownerId: olga.id, status: 'Active', studentJoinCode: 'OAKST123', teacherJoinCode: 'OAKTE123', roles: [{ name: 'Office', permissions: ['fees'] }] });
  await Member.create([[olga, 'Owner'], [tara, 'Teacher'], [off, 'Teacher', place.roles[0]._id], [ana, 'Student'], [bob, 'Student'], [cid, 'Student']].map(([w, role, roleId]: any) => ({ institutionId: place._id, userId: w.id, role, roleId, status: 'Active' })));
  const cls = await Class.create({ institutionId: place._id, name: '10 A', teacherId: tara.id, students: [ana.id, bob.id], subjects: [], inviteLink: 'x', classCode: 'SAAAA111' });
  return { olga, tara, off, ana, bob, cid, place: String(place._id), k: String(cls._id) };
};
const f = (m: string, p: string, w: Who, body?: unknown) => call(m, `/fees${p}`, body, w.token);
const on = (n: number) => new Date(Date.now() + 5.5 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
const plan = { title: 'Tuition', parts: [{ title: 'First', amount: 500000, dueOn: on(-5) }, { title: 'Second', amount: 500050, dueOn: on(40) }] };
const told = async (w: Who) => (await call('GET', '/notifications', undefined, w.token)).data.items.map((n: any) => n.title);

test('who sees and changes fees; what each student owes', async () => {
  const { olga, tara, off, ana, bob, cid, place, k } = await setUp();
  for (const w of [tara, ana]) {
    for (const [m, p, b] of [['GET', `/space/${place}`], ['GET', `/class/${k}`], ['POST', `/class/${k}/plans`, plan], ['GET', `/space/${place}/students/${bob.id}`], ['POST', `/space/${place}/payments`, { studentId: ana.id, amount: 100, method: 'cash' }]] as [string, string, unknown?][]) {
      assert.equal((await f(m, p, w, b)).status, 403, `${m} ${p}`);
    }
  }
  for (const parts of [[], [{ amount: 0, dueOn: on(1) }], [{ amount: 10.5, dueOn: on(1) }], [{ amount: '500', dueOn: on(1) }], [{ amount: 500, dueOn: '2026-02-30' }]]) {
    assert.equal((await f('POST', `/class/${k}/plans`, off, { title: 'X', parts })).status, 400, JSON.stringify(parts));
  }
  const made = (await f('POST', `/class/${k}/plans`, off, plan)).data._id;
  let mine = (await f('GET', `/space/${place}/mine`, ana)).data;
  assert.deepEqual([mine.outstanding, mine.overdue, mine.lines.map((x: any) => x.state)], [1000050, 500000, ['overdue', 'due']]);
  // Somebody who joins later owes it too; nobody else does.
  assert.deepEqual((await f('GET', `/space/${place}/mine`, cid)).data.lines, []);
  await Class.updateOne({ _id: k }, { $addToSet: { students: cid.id } });
  assert.equal((await f('GET', `/space/${place}/mine`, cid)).data.outstanding, 1000050);
  // A discount needs a reason, and can go for the rest of the fee.
  const first = mine.lines[0]._id;
  assert.equal((await f('PUT', `/dues/${first}`, off, { discount: 100000 })).status, 400);
  assert.equal((await f('PUT', `/dues/${first}`, off, { discount: 500001, reason: 'x' })).status, 400);
  assert.equal((await f('PUT', `/dues/${first}`, ana, { waived: true, reason: 'me' })).status, 403);
  assert.equal((await f('PUT', `/dues/${first}`, off, { discount: 100000, reason: 'Sister here', rest: true })).status, 200);
  assert.equal((await f('GET', `/space/${place}/mine`, ana)).data.outstanding, 800050);
  // The fee changes for everyone; what is particular to a student stays.
  const parts = (await f('GET', `/class/${k}`, off)).data.plans[0].parts;
  assert.equal((await f('PUT', `/plans/${made}`, off, { title: 'Tuition', parts: [{ ...parts[0], amount: 600000 }, parts[1]] })).status, 200);
  assert.equal((await f('GET', `/space/${place}/mine`, ana)).data.outstanding, 900050);
  assert.equal((await f('GET', `/space/${place}/mine`, bob)).data.outstanding, 1100050);
  const over = (await f('GET', `/space/${place}`, off)).data;
  assert.deepEqual([over.outstanding, over.overdue, over.canChangeAccount], [900050 + 1100050 * 2, 500000 + 600000 * 2, false]);
  // Two at once do not make a due twice.
  await Promise.all([1, 2, 3, 4].map(() => f('GET', `/class/${k}`, olga)));
  assert.equal(await Due.countDocuments(), 6);
  assert.equal((await f('DELETE', `/plans/${made}`, off)).status, 200);
  assert.equal((await f('GET', `/space/${place}/mine`, bob)).data.outstanding, 0);
});

test('paying by UPI: told by the student, confirmed by staff, one receipt each', async () => {
  const { olga, tara, off, ana, bob, place, k } = await setUp();
  await f('POST', `/class/${k}/plans`, off, plan);
  const say = (w: Who, reference: string, amount = 500000) => f('POST', `/space/${place}/claims`, w, { amount, reference });
  assert.equal((await say(ana, '123456789012')).status, 400, 'no UPI ID yet');
  // Where the money goes is for the owner, and the others hear of it.
  assert.equal((await f('PUT', `/space/${place}/account`, off, { upiId: 'me@bank', payee: 'Me' })).status, 403);
  for (const upiId of ['oak', 'oak@', 'a b@bank', 'oak@ok.in&am=1']) assert.equal((await f('PUT', `/space/${place}/account`, olga, { upiId, payee: 'Oak' })).status, 400, upiId);
  assert.equal((await f('PUT', `/space/${place}/account`, olga, { upiId: 'Oak.School@okbank', payee: 'Oak School' })).status, 200);
  assert.ok((await told(off)).includes('The UPI ID for fees was changed'));
  assert.equal((await f('GET', `/space/${place}/mine`, ana)).data.account.upiId, 'oak.school@okbank');
  for (const bad of ['12345', 'abcdefghijkl']) assert.equal((await say(ana, bad)).status, 400);
  const paid = (await say(ana, '1234 5678 9012', 700000)).data;
  assert.equal((await say(bob, '123456789012')).message, 'That UPI reference has been given already');
  assert.equal((await f('GET', `/space/${place}/mine`, ana)).data.outstanding, 1000050, 'nothing is paid until it is found');
  assert.ok((await told(off)).some((t: string) => t.startsWith('ana paid')));
  for (const w of [ana, tara]) assert.equal((await f('POST', `/payments/${paid._id}/decision`, w, { action: 'confirm' })).status, 403);
  // Two people confirm at once: one receipt.
  const both = await Promise.all([off, olga].map((w) => f('POST', `/payments/${paid._id}/decision`, w, { action: 'confirm' })));
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  const r = (await f('GET', `/payments/${paid._id}`, ana)).data;
  assert.match(r.receiptNo, /^20\d\d-\d\d\/0001$/);
  assert.deepEqual([r.lines, r.words, r.staff], [[{ title: 'Tuition · First', amount: 500000 }, { title: 'Tuition · Second', amount: 200000 }], 'Rupees seven thousand only', false]);
  assert.equal((await f('GET', `/payments/${paid._id}`, bob)).status, 403);
  let mine = (await f('GET', `/space/${place}/mine`, ana)).data;
  assert.deepEqual([mine.outstanding, mine.overdue, mine.lines.map((x: any) => [x.state, x.left])], [300050, 0, [['paid', 0], ['due', 300050]]]);
  // The page to print: names are never read as code.
  const link = (await f('POST', `/payments/${paid._id}/download`, ana)).data.path;
  const page = await fetch(base + link);
  const html = await page.text();
  assert.ok(page.headers.get('content-type')?.startsWith('text/html') && page.headers.get('content-security-policy')?.startsWith("default-src 'none'"));
  assert.ok(html.includes('Oak &#60;School&#62;') && !html.includes('<School>'));
  // Cash at the office; many at once keep their numbers apart, with none left out.
  const many = await Promise.all(Array.from({ length: 6 }, () => f('POST', `/space/${place}/payments`, off, { studentId: bob.id, amount: 1000, method: 'cash' })));
  assert.deepEqual(many.map((x) => x.status), Array(6).fill(200), many.map((x) => x.raw).join());
  assert.deepEqual((await Payment.find({ receiptNo: { $exists: true } }).distinct('receiptNo')).map((x: string) => x.slice(-4)), ['0001', '0002', '0003', '0004', '0005', '0006', '0007']);
  // A refused payment frees its reference; a cancelled receipt brings the debt back and keeps its number.
  const wrong = (await say(bob, '222222222222')).data;
  assert.equal((await f('POST', `/payments/${wrong._id}/decision`, off, { action: 'refuse' })).status, 400, 'needs a reason');
  assert.equal((await f('POST', `/payments/${wrong._id}/decision`, off, { action: 'refuse', reason: 'Not in the bank' })).status, 200);
  const again = await say(bob, '222222222222');
  assert.equal(again.status, 200);
  assert.equal((await f('DELETE', `/payments/${again.data._id}`, ana)).status, 409);
  assert.equal((await f('DELETE', `/payments/${again.data._id}`, bob)).status, 200);
  assert.equal((await f('POST', `/payments/${paid._id}/decision`, off, { action: 'cancel', reason: 'Wrong student' })).status, 200);
  mine = (await f('GET', `/space/${place}/mine`, ana)).data;
  assert.deepEqual([mine.outstanding, mine.payments[0].state], [1000050, 'cancelled']);
  assert.ok((await f('POST', `/space/${place}/payments`, off, { studentId: ana.id, amount: 1100000, method: 'bank', reference: 'n1' })).data.receiptNo.endsWith('0008'));
  mine = (await f('GET', `/space/${place}/mine`, ana)).data;
  assert.deepEqual([mine.outstanding, mine.credit], [0, 99950]);
  assert.equal((await f('POST', `/space/${place}/payments`, off, { studentId: bob.id, amount: 1, method: 'cash', paidOn: on(1) })).status, 400);
  assert.equal((await f('POST', `/space/${place}/payments`, off, { studentId: tara.id, amount: 1, method: 'cash' })).status, 404);
  // The class's file.
  const csv = await (await fetch(base + (await f('POST', `/class/${k}/download`, off)).data.path)).text();
  assert.ok(csv.includes('0008') && csv.includes('cancelled'));
  // A student who has left still has the receipts.
  await Member.deleteOne({ userId: ana.id });
  assert.equal((await f('GET', `/payments/${paid._id}`, ana)).status, 200);
  assert.equal((await f('GET', `/space/${place}/mine`, ana)).status, 403);
});

test('reminders go once, in the daytime; what stays when a class or an account goes', async () => {
  const { off, ana, bob, place, k } = await setUp();
  const { FeesService, inWords } = await import('../services/fees.service');
  await f('POST', `/class/${k}/plans`, off, { title: 'Bus', parts: [{ amount: 50000, dueOn: on(2) }, { amount: 50000, dueOn: on(-8) }, { amount: 50000, dueOn: on(20) }] });
  await f('POST', `/space/${place}/payments`, off, { studentId: bob.id, amount: 50000, method: 'cash' });
  const at = (day: string, hour: number) => Date.parse(`${day}T00:00:00Z`) - 5.5 * 3600_000 + hour * 3600_000;
  assert.equal(await FeesService.remindAll(at(on(0), 3)), 0, 'not at night');
  // Ana: one soon, one a week late. Bob has paid the late one.
  const sent = await Promise.all([FeesService.remindAll(at(on(0), 10)), FeesService.remindAll(at(on(0), 10))]);
  assert.equal(sent[0]! + sent[1]!, 3);
  assert.equal(await FeesService.remindAll(at(on(0), 15)), 0);
  assert.equal(await FeesService.remindAll(at(on(2), 10)), 2, 'on the day itself');
  assert.equal((await told(ana)).filter((t: string) => t.includes('was due')).length, 1);
  assert.equal((await f('POST', `/class/${k}/remind`, off)).data.reminded, 1);
  assert.equal((await f('POST', `/class/${k}/remind`, off)).status, 400);
  assert.deepEqual([inWords(10205005), inWords(1234567800), inWords(50)], ['Rupees one lakh two thousand fifty and five paise only', 'Rupees one crore twenty three lakh forty five thousand six hundred seventy eight only', 'fifty paise only']);
  // An erased account: its payments stay in the institution's books, without a name.
  await FeesService.forget(bob.id);
  const kept = await Payment.find().lean();
  assert.deepEqual([kept.length, kept[0].receipt.student, kept[0].receipt.payer], [1, 'Deleted User', '']);
  assert.equal(await Due.countDocuments({ studentId: bob.id }), 0);
  await FeesService.removeClass(k);
  assert.deepEqual([await Due.countDocuments(), await Payment.countDocuments()], [0, 1]);
  assert.equal((await f('GET', `/space/${place}/mine`, ana)).data.outstanding, 0);
  assert.equal(await Account.countDocuments(), 1);
});
