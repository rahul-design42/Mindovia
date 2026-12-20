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


/** A day that makes someone this many years old today. */
const born = (years: number) => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d.toISOString().slice(0, 10);
};
/** A student of 15. */
const child = (name: string) => signUp(name, 'student', { birthDate: born(15) });
const chat = (m: string, p: string, body: unknown, who: { token: string }) => call(m, `/chat${p}`, body, who.token);
const start = (from: any, to: any) => chat('POST', '/conversations/direct', { userId: to.id }, from);
const say = (who: any, id: string, text: string) => chat('POST', `/conversations/${id}/messages`, { text }, who);
const names = async (who: any, q = '') => ((await chat('GET', `/people?q=${q}`, undefined, who)).data as any[]).map((p) => p.displayName);
const detail = async (who: any, id: string) => (await chat('GET', `/conversations/${id}`, undefined, who)).data;

/**
 * Oak School. tess takes 10 A, where kim and ken (15) and ada (25) are; theo takes 10 B with zed (15).
 * lee (15) is in no class. otto (adult) and kit (15) are outside.
 */
const setUp = async () => {
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
  mails.length = 0;
  const Institution = (await import('../models/Institution')).default;
  const Member = (await import('../models/InstitutionMember')).default;
  const Class = (await import('../models/Class')).default;
  const [office, tess, theo, sue, ada, otto] = await Promise.all([signUp('office', 'teacher'), signUp('tess', 'teacher'), signUp('theo', 'teacher'), signUp('sue', 'teacher'), signUp('ada'), signUp('otto')]);
  const [kim, ken, zed, lee, kit] = await Promise.all(['kim', 'ken', 'zed', 'lee', 'kit'].map((n) => child(n)));
  await User.updateOne({ _id: office.id }, { globalRole: 'Institution Admin' });
  const place: any = await Institution.create({ name: 'Oak School', institutionType: 'School', slug: 'oak', ownerId: office.id, status: 'Active', studentJoinCode: 'OAKST123', teacherJoinCode: 'OAKTE123' });
  const id = String(place._id);
  await Member.create([[office, 'Owner'], [tess, 'Teacher'], [theo, 'Teacher'], [sue, 'Teacher'], [ada, 'Student'], [kim, 'Student'], [ken, 'Student'], [zed, 'Student'], [lee, 'Student']]
    .map(([u, role]: any) => ({ institutionId: id, userId: u.id, role, status: 'Active' })));
  const a: any = await Class.create({ name: '10 A', inviteLink: 'a', institutionId: id, teacherId: tess.id, students: [kim.id, ken.id, ada.id] });
  await Class.create({ name: '10 B', inviteLink: 'b', institutionId: id, teacherId: theo.id, students: [zed.id] });
  return { id, a, office, tess, theo, sue, ada, otto, kim, ken, zed, lee, kit, Class, Member, Institution };
};

test('sign-up: date of birth and the terms, alone at any age', async () => {
  const form = { role: 'student', displayName: 'N', username: 'nina', email: 'nina@example.com', password: PASSWORD, agree: true };
  const tries: [object, string][] = [
    [{}, 'Enter your date of birth'], [{ birthDate: '2011-02-30' }, 'Enter your date of birth'], [{ birthDate: born(-1) }, 'Enter your date of birth'],
    [{ birthDate: born(20), agree: false }, 'Please agree to the terms and the privacy policy']
  ];
  for (const [more, message] of tries) {
    const r = await call('POST', '/auth/register', { ...form, ...more });
    assert.deepEqual([r.status, r.message], [400, message]);
  }
  assert.equal((await call('POST', '/auth/register', { ...form, birthDate: born(18) })).status, 201);
  // Teachers are adults by the terms, and are not asked.
  assert.equal((await call('POST', '/auth/register', { role: 'teacher', displayName: 'T', username: 'tina', email: 'tina@example.com', password: PASSWORD, agree: true })).status, 201);

  // Under 18 they sign up by themselves, and nothing about a parent is asked or kept.
  assert.equal((await call('POST', '/auth/register', { ...form, username: 'nico', email: 'nico@example.com', birthDate: born(15) })).status, 201);
  const nel = await signUp('nel', 'student', { birthDate: born(15), guardianEmail: 'someone@example.com' });
  const stored: any = await User.collection.findOne({ username: 'nel' });
  assert.ok(stored.agreed.version && stored.agreed.at && !('guardian' in stored));
  assert.ok(!mails.some((m) => m.includes('someone@example.com')));
  // The date of birth cannot be changed to grow up.
  await call('PUT', '/users/profile', { birthDate: '1990-01-01' }, nel.token);
  assert.equal((await call('PUT', '/account/age', { birthDate: '1990-01-01', agree: true }, nel.token)).status, 400);
  assert.equal(((await User.findById(nel.id)) as any).birthDate.toISOString().slice(0, 10), born(15));
});

test('an account from before ages were asked is treated as a child until it says', async () => {
  const p = await setUp();
  await User.updateOne({ _id: p.ada.id }, { $unset: { birthDate: 1 } });
  // Theo does not teach her class: an adult may write to him, a child may not.
  assert.equal((await start(p.ada, p.theo)).status, 403);
  assert.ok(!(await names(p.ada)).includes('theo'));
  assert.equal((await call('PUT', '/account/age', { birthDate: born(25) }, p.ada.token)).status, 400, 'the terms too');
  assert.equal((await call('PUT', '/account/age', { birthDate: born(25), agree: true }, p.ada.token)).status, 200);
  assert.equal((await start(p.ada, p.theo)).status, 200);
  assert.equal((await call('PUT', '/account/age', { birthDate: born(15), agree: true }, p.tess.token)).status, 400);
});

test('who may write to a child', async () => {
  const p = await setUp();
  const { office, tess, theo, sue, ada, otto, kim, ken, zed, lee, kit } = p;
  const can = async (a: any, b: any) => (await start(a, b)).status === 200;
  // Their own teacher, adult classmates, other children of the institution, and the institution itself. Both ways.
  for (const [a, b] of [[tess, kim], [kim, tess], [ada, kim], [kim, ken], [kim, zed], [office, lee], [lee, office]]) assert.ok(await can(a, b));
  // Not another teacher of the institution, not a teacher of no class, not an adult student of another class.
  for (const [a, b] of [[theo, kim], [kim, theo], [sue, kim], [tess, lee], [ada, zed], [zed, ada]]) assert.ok(!(await can(a, b)));
  // Nobody outside, and they are told only that there is no such person.
  assert.deepEqual([(await start(otto, kim)).status, (await start(kim, otto)).status, (await start(otto, kit)).status, (await start(kit, kim)).status], [404, 403, 404, 403]);
  // Nor found.
  assert.deepEqual([await names(otto, 'kim'), await names(tess, 'kim'), await names(theo, 'kim'), await names(kim, 'otto')], [[], ['kim'], [], []]);
  assert.deepEqual(await names(kim), ['ada', 'ken', 'lee', 'Oak School', 'tess', 'zed']);
  // Adults go on as before.
  assert.ok(await can(tess, theo));
  assert.equal((await chat('PUT', '/settings', { messageMe: 'Everyone' }, kim)).status, 403);

  // The institution may turn off messages between its adults and its children.
  const t = (await start(tess, kim)).data._id;
  assert.equal((await say(tess, t, 'Homework?')).status, 201);
  assert.equal((await call('PATCH', `/institutions/${p.id}/settings`, { childChat: false }, tess.token)).status, 403);
  assert.equal((await call('PATCH', `/institutions/${p.id}/settings`, { childChat: false }, office.token)).status, 200);
  assert.deepEqual([(await say(tess, t, 'x')).status, (await say(kim, t, 'x')).status, (await start(kim, zed)).status, (await start(kim, office)).status], [403, 403, 200, 200]);
  await call('PATCH', `/institutions/${p.id}/settings`, { childChat: true }, office.token);
  assert.equal((await say(tess, t, 'x')).status, 201);

  // Leaving the class ends it, for editing too; what was said can still be read. A request from before goes nowhere.
  const last = (await say(tess, t, 'before')).data;
  await p.Class.updateOne({ _id: p.a._id }, { $pull: { students: kim.id } });
  assert.deepEqual([(await say(tess, t, 'x')).status, (await chat('PATCH', `/messages/${last._id}`, { text: 'y' }, tess)).status], [403, 403]);
  const seen = await detail(tess, t);
  assert.deepEqual([seen.send.why, seen.other.online, seen.other.lastSeen], ['apart', false, null]);
  assert.equal((await chat('GET', `/conversations/${t}/messages`, undefined, kim)).data.messages.length, 3);
});

test('groups with children', async () => {
  const p = await setUp();
  const { tess, theo, sue, kim, ken, zed, ada } = p;
  const group = (who: any, people: any[]) => chat('POST', '/conversations/group', { name: 'Batch', memberIds: people.map((x) => x.id) }, who);
  const no = await group(tess, [kim, theo]);
  assert.deepEqual([no.status, no.message.startsWith('You cannot add')], [400, true], 'another adult cannot reach a child through a group');
  assert.equal((await group(theo, [kim])).status, 400);
  assert.equal((await group(kim, [tess, zed])).status, 400);
  const made = await group(tess, [kim, ken, ada]);
  assert.equal(made.status, 201, made.raw);
  const id = made.data._id;
  assert.equal((await chat('POST', `/conversations/${id}/members`, { userIds: [sue.id] }, tess)).status, 400);
  assert.equal((await group(tess, [theo, sue])).status, 201, 'adults among themselves');

  const who = async (x: any) => ((await detail(x, id))?.members ?? []).map((m: any) => m.displayName).sort();
  // A child who leaves the class leaves the group, not the teacher.
  await p.Class.updateOne({ _id: p.a._id }, { $pull: { students: ken.id } });
  assert.equal((await say(tess, id, 'Test on Monday')).status, 201);
  assert.deepEqual(await who(tess), ['ada', 'kim', 'tess']);
  assert.equal((await chat('GET', `/conversations/${id}/messages`, undefined, ken)).status, 404);
  // A teacher who no longer takes the class leaves it, even as its owner, and cannot read on.
  await p.Class.updateOne({ _id: p.a._id }, { teacherId: theo.id, $addToSet: { students: ken.id } });
  assert.equal((await chat('GET', `/conversations/${id}/messages`, undefined, tess)).status, 404);
  const left = await detail(ada, id);
  assert.deepEqual([left.members.map((m: any) => m.displayName).sort(), left.members.filter((m: any) => m.role === 'owner').length], [['ada', 'kim'], 1]);
});

test('adults: a chat closes with the shared institution, and can be asked for again', async () => {
  const p = await setUp();
  const { tess, theo, otto } = p;
  const id = (await start(tess, theo)).data._id;
  await say(tess, id, 'one');
  await p.Member.deleteOne({ userId: theo.id });
  assert.deepEqual([(await say(tess, id, 'two')).status, (await detail(tess, id)).send.why], [403, 'apart']);
  assert.equal((await start(theo, tess)).data._id, id);
  for (const t of ['a', 'b', 'c']) assert.equal((await say(theo, id, t)).status, 201);
  assert.equal((await say(theo, id, 'd')).status, 403);
  // Saying no to it closes it again, and does not destroy what they had.
  assert.equal((await chat('POST', `/conversations/${id}/decline`, {}, tess)).status, 200);
  assert.equal((await chat('GET', `/conversations/${id}/messages`, undefined, tess)).data.messages.length, 4);
  assert.equal((await say(theo, id, 'e')).status, 403);
  await start(theo, tess);
  assert.equal((await chat('POST', `/conversations/${id}/accept`, {}, tess)).status, 200);
  assert.deepEqual([(await say(theo, id, 'f')).status, (await say(tess, id, 'g')).status], [201, 201]);

  // A request that was accepted lasts, whoever is where.
  const r = (await start(otto, tess)).data._id;
  await say(otto, r, 'Hello');
  await chat('POST', `/conversations/${r}/accept`, {}, tess);
  assert.equal((await say(tess, r, 'Hello')).status, 201);
});

test('what is taken back can still be reported, for 90 days, and by nobody else', async () => {
  const p = await setUp();
  const { tess, kim, ken, theo, otto } = p;
  const Kept = (await import('../modules/chat/models/KeptMessage')).default;
  const Report = (await import('../models/Report')).default;
  const { purgeKeptMessages } = await import('../modules/chat/chat.service');
  const id = (await start(tess, kim)).data._id;
  const m = (await say(tess, id, 'something wrong')).data;
  await chat('PATCH', `/messages/${m._id}`, { text: 'something nice' }, tess);
  assert.equal((await chat('DELETE', `/messages/${m._id}?for=everyone`, undefined, tess)).status, 200);
  const page = await chat('GET', `/conversations/${id}/messages`, undefined, kim);
  assert.ok(!page.raw.includes('something'), 'gone from the app');
  assert.ok(!JSON.stringify(await Kept.find()).includes('something'), 'kept encrypted');

  assert.equal((await call('POST', '/reports', { kind: 'message', targetId: m._id, reason: 'harassment' }, ken.token)).status, 404);
  assert.ok((await call('POST', '/reports', { kind: 'message', targetId: m._id, reason: 'harassment' }, kim.token)).status < 300);
  assert.equal(((await Report.findOne({ kind: 'message' })) as any).snapshot, 'something nice');
  // Reporting the person carries what they last wrote in private, the first wording too.
  assert.ok((await call('POST', '/reports', { kind: 'user', targetId: tess.id, reason: 'harassment' }, kim.token)).status < 300);
  assert.equal(((await Report.findOne({ kind: 'user' })) as any).snapshot.split('\n').sort().join('|'), '(before an edit) something wrong|(deleted) something nice');
  // Somebody else's report of the same person shows none of it.
  await call('POST', '/reports', { kind: 'user', targetId: tess.id, reason: 'spam' }, theo.token);
  assert.equal(((await Report.findOne({ kind: 'user', reporterId: theo.id })) as any).snapshot, '');

  // A declined request leaves its copy as well.
  const r = (await start(otto, theo)).data._id;
  const n = (await say(otto, r, 'spam spam')).data;
  await chat('POST', `/conversations/${r}/decline`, {}, theo);
  assert.ok((await call('POST', '/reports', { kind: 'message', targetId: n._id, reason: 'spam' }, theo.token)).status < 300);
  assert.equal(((await Report.findOne({ targetId: n._id })) as any).snapshot, 'spam spam');

  const before = await Kept.countDocuments();
  assert.equal(await purgeKeptMessages(new Date(Date.now() + 89 * 86400_000)), 0);
  assert.equal(await purgeKeptMessages(new Date(Date.now() + 91 * 86400_000)), before);
  assert.equal(await Kept.countDocuments(), 0);
});
