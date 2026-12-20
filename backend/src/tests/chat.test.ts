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

const chat = (m: string, p: string, body: unknown, who: { token: string }) => call(m, `/chat${p}`, body, who.token);
const inbox = async (who: any) => (await chat('GET', '/conversations', undefined, who)).data as { chats: any[] };
const asking = async (who: any) => (await inbox(who)).chats.filter((c) => c.request === 'in');
const open = async (from: any, to: any) => (await chat('POST', '/conversations/direct', { userId: to.id }, from)).data._id as string;
const say = (who: any, id: string, text: string, more: object = {}) => chat('POST', `/conversations/${id}/messages`, { text, ...more }, who);
const texts = async (who: any, id: string) => ((await chat('GET', `/conversations/${id}/messages`, undefined, who)).data.messages as any[]).map((m) => m.text);

test('direct chat: one per pair, unread, ticks, edit, delete, clear', async () => {
  const { tea, s1, s2, out } = await setUp();
  const ChatMessage = (await import('../modules/chat/models/ChatMessage')).default;

  // One chat for two people, whoever opens it. Nothing shows in an inbox until something is said.
  const id = await open(s1, tea);
  assert.equal(await open(tea, s1), id);
  assert.equal((await chat('POST', '/conversations/direct', { userId: s1.id }, s1)).status, 400, 'not with yourself');
  assert.deepEqual([(await inbox(s1)).chats.length, (await inbox(tea)).chats.length], [0, 0]);
  assert.equal((await chat('GET', `/conversations/${id}`, undefined, s2)).status, 404, 'not for others');
  assert.equal((await say(s2, id, 'hi')).status, 404);

  assert.equal((await say(s1, id, '   ')).status, 400);
  const first = await say(s1, id, 'Hello ma’am', { clientId: 'a1' });
  assert.deepEqual([first.status, first.data.seq, first.data.text], [201, 1, 'Hello ma’am']);
  // A retry of the same message is not a second message.
  assert.equal((await say(s1, id, 'Hello ma’am', { clientId: 'a1' })).data._id, first.data._id);
  await say(s1, id, 'Is there class tomorrow?');
  // The words are not stored as they are.
  const stored: any = await ChatMessage.findOne({ conversationId: id, seq: 1 });
  assert.ok(stored.body.encryptedMessage && !JSON.stringify(stored).includes('Hello'), 'kept encrypted');

  // Sent: one tick until the other device fetches, then delivered; read when they open it.
  assert.equal((await inbox(s1)).chats[0].last.tick, 'sent');
  let hers = (await inbox(tea)).chats[0];
  assert.deepEqual([hers.name, hers.unread, hers.last.text, hers.last.mine, hers.request], ['sid', 2, 'Is there class tomorrow?', false, null]);
  assert.equal((await inbox(s1)).chats[0].last.tick, 'delivered');
  assert.deepEqual((await chat('GET', '/unread', undefined, tea)).data, { chats: 1, requests: 0, notifications: 0 });
  assert.deepEqual(await texts(tea, id), ['Hello ma’am', 'Is there class tomorrow?']);
  assert.equal((await chat('POST', `/conversations/${id}/read`, { seq: 2 }, tea)).data.readSeq, 2);
  assert.deepEqual([(await inbox(tea)).chats[0].unread, (await inbox(s1)).chats[0].last.tick], [0, 'read']);
  const detail = (await chat('GET', `/conversations/${id}`, undefined, s1)).data;
  assert.deepEqual([detail.kind, detail.other.displayName, detail.send, detail.receipts[0].readSeq], ['direct', 'tess', { ok: true, why: '' }, 2]);

  // An answer that quotes a message.
  const answer = await say(tea, id, 'Yes, at nine.', { replyTo: first.data._id });
  assert.deepEqual([answer.data.replyTo.text, answer.data.replyTo.senderName], ['Hello ma’am', 'sid']);
  assert.equal((await say(tea, id, 'x', { replyTo: 'aaaaaaaaaaaaaaaaaaaaaaaa' })).status, 400);

  // Paging: older messages before a number, newer ones after it.
  let page = (await chat('GET', `/conversations/${id}/messages?limit=2`, undefined, s1)).data;
  assert.deepEqual([page.messages.map((m: any) => m.seq), page.more], [[2, 3], true]);
  page = (await chat('GET', `/conversations/${id}/messages?before=2`, undefined, s1)).data;
  assert.deepEqual([page.messages.map((m: any) => m.seq), page.more], [[1], false]);
  assert.deepEqual((await chat('GET', `/conversations/${id}/messages?after=2`, undefined, s1)).data.messages.map((m: any) => m.seq), [3]);

  // Changing: one's own, for a while. Deleting: for oneself, or for everyone.
  assert.equal((await chat('PATCH', `/messages/${first.data._id}`, { text: 'Nope' }, tea)).status, 403);
  const edited = await chat('PATCH', `/messages/${first.data._id}`, { text: 'Hello ma’am!' }, s1);
  assert.deepEqual([edited.data.text, edited.data.edited], ['Hello ma’am!', true]);
  await ChatMessage.collection.updateOne({ _id: new mongoose.Types.ObjectId(String(first.data._id)) }, { $set: { createdAt: new Date(Date.now() - 16 * 60_000) } });
  assert.equal((await chat('PATCH', `/messages/${first.data._id}`, { text: 'Late' }, s1)).status, 400);
  assert.equal((await chat('DELETE', `/messages/${answer.data._id}`, undefined, s1)).status, 200, 'for me');
  assert.deepEqual([await texts(s1, id), (await texts(tea, id)).length], [['Hello ma’am!', 'Is there class tomorrow?'], 3]);
  assert.equal((await chat('DELETE', `/messages/${answer.data._id}?for=everyone`, undefined, s1)).status, 403, 'not someone else’s');
  const taken = await chat('DELETE', `/messages/${answer.data._id}?for=everyone`, undefined, tea);
  assert.deepEqual([taken.data.deleted, taken.data.text], [true, '']);
  assert.equal((await inbox(tea)).chats[0].last.text, 'This message was deleted');

  // Deleting the chat is for oneself: it leaves the inbox, and comes back with the next message, without the old ones.
  assert.equal((await chat('DELETE', `/conversations/${id}`, undefined, s1)).status, 200);
  assert.deepEqual([(await inbox(s1)).chats.length, (await inbox(tea)).chats.length], [0, 1]);
  await say(tea, id, 'See you');
  assert.deepEqual([await texts(s1, id), (await inbox(s1)).chats[0].unread], [['See you'], 1]);

  // Quiet: a muted chat does not count on the badge.
  assert.equal((await chat('PUT', `/conversations/${id}/mute`, { until: 'always' }, s1)).data.muted, true);
  assert.deepEqual([(await inbox(s1)).chats[0].muted, (await chat('GET', '/unread', undefined, s1)).data.chats], [true, 0]);
  assert.equal((await chat('PUT', `/conversations/${id}/mute`, { until: null }, s1)).data.muted, false);
  assert.equal((await chat('GET', '/conversations', undefined, out)).data.chats.length, 0);
});

test('strangers, requests and blocking', async () => {
  const { tea, s1, out } = await setUp();
  const find = async (who: any, q: string) => ((await chat('GET', `/people?q=${q}`, undefined, who)).data as any[]).map((p) => [p.displayName, p.known]);

  // People of one's institutions are listed; anyone else only by their whole username.
  assert.deepEqual((await find(s1, '')).map((p) => p[0]), ['olga', 'sal', 'sky', 'tess', 'theo']);
  assert.deepEqual(await find(s1, 'te'), [['tess', true]]);
  assert.deepEqual(await find(s1, 'otto'), [['otto', false]]);
  assert.deepEqual(await find(s1, 'ott'), [], 'not from a part of it');

  // An institution's own account is the institution: it is found, named and shown as that, never as a person.
  await User.updateOne({ username: 'olga' }, { globalRole: 'Institution Admin' });
  assert.deepEqual(await find(s1, 'oak'), [['Oak School', true]]);
  const office = (await chat('GET', '/people?q=oak', undefined, s1)).data[0];
  assert.equal(office.org, true);
  const desk = await open(s1, { id: office._id });
  await say(s1, desk, 'Is the office open on Saturday?');
  assert.deepEqual([(await inbox(s1)).chats[0].name, (await chat('GET', `/conversations/${desk}`, undefined, s1)).data.other.org], ['Oak School', true]);
  await User.updateOne({ username: 'olga' }, { globalRole: 'User' });

  // A stranger's chat is a request: a few messages, waiting to be allowed, none of their words in the list.
  const id = await open(out, s1);
  for (const t of ['Hi', 'Are you Sid?', 'From school']) assert.equal((await say(out, id, t)).status, 201);
  assert.equal((await say(out, id, 'Hello??')).status, 403, 'no more until answered');
  assert.deepEqual([(await inbox(s1)).chats.length, (await asking(s1)).map((r) => [r.name, r.last.text])], [2, [['otto', '']]]);
  // Blocked instead: gone from the list and the number on the tab, and back when unblocked.
  const badge = async () => (await chat('GET', '/unread', undefined, s1)).data.requests;
  await chat('PUT', `/blocks/${out.id}`, {}, s1);
  assert.deepEqual([(await asking(s1)).length, await badge(), (await chat('GET', `/conversations/${id}`, undefined, s1)).data.send.why], [0, 0, 'blocked']);
  await chat('DELETE', `/blocks/${out.id}`, undefined, s1);
  assert.deepEqual([(await asking(s1)).length, await badge()], [1, 1]);
  assert.deepEqual([(await inbox(out)).chats[0].request, (await chat('GET', '/unread', undefined, s1)).data.requests], ['out', 1]);
  assert.equal((await say(s1, id, 'Who is this?')).status, 403, 'accept first');
  // Looking at a request does not tell the stranger it was seen, nor whether one is online.
  await chat('POST', `/conversations/${id}/read`, {}, s1);
  assert.deepEqual([(await inbox(out)).chats[0].last.tick, (await chat('GET', `/conversations/${id}`, undefined, out)).data.other.lastSeen], ['delivered', null]);
  assert.equal((await chat('POST', `/conversations/${id}/accept`, {}, out)).status, 400, 'not one’s own request');
  assert.equal((await chat('POST', `/conversations/${id}/accept`, {}, s1)).status, 200);
  assert.equal((await say(s1, id, 'Who is this?')).status, 201);
  assert.equal((await say(out, id, 'Otto')).status, 201);
  assert.deepEqual([(await asking(s1)).length, (await inbox(s1)).chats[0].request], [0, null]);

  // Blocking: neither can write; the blocked person is not told why. Unblocking brings it back.
  assert.equal((await chat('PUT', `/blocks/${out.id}`, {}, s1)).status, 200);
  assert.deepEqual((await chat('GET', '/blocks', undefined, s1)).data.map((p: any) => p.displayName), ['otto']);
  assert.deepEqual([(await say(out, id, 'Hey')).status, (await say(s1, id, 'Hey')).status], [403, 403]);
  assert.deepEqual([(await chat('GET', `/conversations/${id}`, undefined, out)).data.send.why, (await chat('GET', `/conversations/${id}`, undefined, s1)).data.send.why], ['unavailable', 'blocked']);
  assert.equal((await chat('DELETE', `/blocks/${out.id}`, undefined, s1)).status, 200);
  assert.equal((await say(out, id, 'Back')).status, 201);
  // A blocked person cannot start a chat either, nor find the person.
  await chat('PUT', `/blocks/${out.id}`, {}, tea);
  assert.equal((await chat('POST', '/conversations/direct', { userId: tea.id }, out)).status, 403);
  assert.deepEqual(await find(out, 'tes'), []);

  // Declining a request removes it for both. Someone may refuse strangers altogether.
  const again = await open(out, (await setUpless()).s2);
  async function setUpless() { return { s2: { id: (await User.findOne({ username: 'sal' }))._id.toString() } }; }
  await say(out, again, 'Hi Sal');
  const sal = { token: (await call('POST', '/auth/login', { identifier: 'sal', password: PASSWORD })).data.token };
  assert.equal((await chat('POST', `/conversations/${again}/decline`, {}, sal)).status, 200);
  assert.deepEqual([(await asking(sal)).length, (await inbox(out)).chats.filter((c) => c.name === 'sal').length], [0, 0]);
  assert.equal((await chat('PUT', '/settings', { messageMe: 'Nobody' }, sal)).status, 400);
  assert.equal((await chat('PUT', '/settings', { messageMe: 'Contacts' }, sal)).data.messageMe, 'Contacts');
  assert.equal((await chat('POST', '/conversations/direct', { userId: (await User.findOne({ username: 'sal' }))._id }, out)).status, 403);
  assert.deepEqual(await find(out, 'sal'), []);
});

test('groups: made, written in, run by admins, left', async () => {
  const { tea, tea2, s1, s2, s3, out } = await setUp();
  const group = (body: object, who: any) => chat('POST', '/conversations/group', body, who);
  assert.equal((await group({ name: 'A', memberIds: [s1.id] }, tea)).status, 400);
  assert.equal((await group({ name: 'Batch A', memberIds: [] }, tea)).status, 400);
  assert.equal((await group({ name: 'Batch A', memberIds: [out.id] }, tea)).status, 400, 'only people one knows');
  const made = await group({ name: 'Batch A', memberIds: [s1.id, s2.id] }, tea);
  assert.equal(made.status, 201, made.raw);
  const id = made.data._id as string;

  // Everyone in it sees it at once, with the line that says who made it.
  const row = (await inbox(s1)).chats[0];
  assert.deepEqual([row.kind, row.name, row.members, row.last.text, row.last.system, row.unread], ['group', 'Batch A', 3, 'tess made the group', true, 0]);
  await say(tea, id, 'Welcome all');
  await say(s1, id, 'Thank you');
  assert.deepEqual([(await inbox(s2)).chats[0].unread, (await inbox(s2)).chats[0].last.sender], [2, 'sid']);
  // Ticks in a group: read only when everyone else has read.
  await chat('POST', `/conversations/${id}/read`, {}, tea);
  assert.equal((await inbox(s1)).chats[0].last.tick, 'delivered');
  await chat('POST', `/conversations/${id}/read`, {}, s2);
  assert.equal((await inbox(s1)).chats[0].last.tick, 'read');

  let info = (await chat('GET', `/conversations/${id}`, undefined, s1)).data;
  assert.deepEqual(info.members.map((m: any) => [m.displayName, m.role]), [['tess', 'owner'], ['sal', 'member'], ['sid', 'member']]);
  // Members do not run the group.
  assert.equal((await chat('PATCH', `/conversations/${id}`, { name: 'Mine' }, s1)).status, 403);
  assert.equal((await chat('POST', `/conversations/${id}/members`, { userIds: [s3.id] }, s1)).status, 403);
  assert.equal((await chat('DELETE', `/conversations/${id}/members/${s2.id}`, undefined, s1)).status, 403);
  assert.equal((await chat('PATCH', `/conversations/${id}/members/${s2.id}`, { role: 'admin' }, s1)).status, 403);

  // Someone added later sees nothing from before.
  assert.equal((await chat('POST', `/conversations/${id}/members`, { userIds: [s3.id, s1.id] }, tea)).data.added, 1);
  assert.deepEqual(await texts(s3, id), ['tess added sky']);
  assert.equal((await chat('POST', `/conversations/${id}/members`, { userIds: [out.id] }, tea)).status, 400);

  // The owner makes an admin; an admin renames, removes members, and may let only admins write.
  assert.equal((await chat('PATCH', `/conversations/${id}/members/${s1.id}`, { role: 'admin' }, tea)).status, 200);
  assert.equal((await chat('PATCH', `/conversations/${id}`, { name: 'Batch A 2026', onlyAdminsPost: true }, s1)).status, 200);
  assert.deepEqual([(await say(s2, id, 'Can I write?')).status, (await say(s1, id, 'Only admins now')).status], [403, 201]);
  assert.equal((await chat('GET', `/conversations/${id}`, undefined, s2)).data.send.why, 'admins');
  assert.equal((await chat('DELETE', `/conversations/${id}/members/${tea.id}`, undefined, s1)).status, 403, 'not the owner');
  assert.equal((await chat('DELETE', `/conversations/${id}/members/${s3.id}`, undefined, s1)).status, 200);
  assert.equal((await chat('GET', `/conversations/${id}`, undefined, s3)).status, 404);
  assert.equal((await inbox(s3)).chats.length, 0);
  // An admin deletes anyone's message for everyone.
  const m = (await say(tea, id, 'Oops')).data._id;
  assert.equal((await chat('DELETE', `/messages/${m}?for=everyone`, undefined, s2)).status, 403);
  assert.equal((await chat('DELETE', `/messages/${m}?for=everyone`, undefined, s1)).status, 200);

  // Leaving: the owner's place passes on. The last one out closes the group.
  assert.equal((await chat('DELETE', `/conversations/${id}/members/${tea.id}`, undefined, tea)).status, 200);
  info = (await chat('GET', `/conversations/${id}`, undefined, s2)).data;
  assert.deepEqual(info.members.map((x: any) => [x.displayName, x.role]), [['sid', 'owner'], ['sal', 'member']]);
  assert.equal((await texts(s2, id)).at(-1), 'tess left');
  await chat('DELETE', `/conversations/${id}/members/${s1.id}`, undefined, s1);
  assert.equal((await chat('DELETE', `/conversations/${id}/members/${s2.id}`, undefined, s2)).data.gone, true);
  const Conversation = (await import('../modules/chat/models/Conversation')).default;
  const ChatMessage = (await import('../modules/chat/models/ChatMessage')).default;
  assert.deepEqual([await Conversation.countDocuments({ kind: 'group' }), await ChatMessage.countDocuments({ conversationId: id })], [0, 0]);
  void tea2;
});

test('notifications: who hears what, and reading them', async () => {
  const { id, owner, tea, s1, s2, s3, out } = await setUp();
  const bell = async (who: any) => (await call('GET', '/notifications', undefined, who.token)).data as { items: any[]; unread: number };

  // A notice reaches everyone in the institution but its author.
  await call('POST', '/announcements', { institutionId: id, title: 'Holiday', message: 'No classes on Friday.' }, owner.token);
  let mine = await bell(s1);
  assert.deepEqual([mine.unread, mine.items[0].kind, mine.items[0].title, mine.items[0].link], [1, 'notice', 'Oak School: Holiday', { screen: 'spaceSection', params: { id, part: 'Notices' } }]);
  assert.deepEqual([(await bell(owner)).unread, (await bell(out)).unread], [0, 0]);

  // Homework and library: the class's students. Checking: the student whose work it was.
  const cls = (await call('POST', '/classes', { institutionId: id, name: 'Batch A' }, tea.token)).data._id;
  await call('PUT', `/classes/${cls}/students`, { studentIds: [s1.id, s2.id] }, tea.token);
  assert.deepEqual((await bell(s2)).items.map((n) => n.title), ['You were added to Batch A', 'Oak School: Holiday']);
  const hw = (await call('POST', '/homework', { classId: cls, title: 'Exercise 1', dueAt: new Date(Date.now() + 86400_000) }, tea.token)).data._id;
  await call('POST', '/materials', { classId: cls, title: 'Chapter 1', text: 'Read it.' }, tea.token);
  assert.deepEqual((await bell(s1)).items.slice(0, 2).map((n) => [n.kind, n.title, n.body]), [['library', 'New note in Batch A', 'Chapter 1'], ['homework', 'Homework in Batch A', 'Exercise 1']]);
  assert.equal((await bell(s3)).unread, 1, 'not in the class: only the notice');
  await call('PUT', `/homework/${hw}/submission`, { text: 'Done' }, s1.token);
  await call('PUT', `/homework/${hw}/submissions/${s1.id}/check`, { remark: 'Good' }, tea.token);
  assert.deepEqual([(await bell(s1)).items[0].title, (await bell(s1)).items[0].link.screen, (await bell(s2)).items[0].kind], ['Homework checked', 'homework', 'library']);

  // A join request reaches those who answer requests; the answer reaches the asker.
  assert.equal((await call('POST', '/institutions/join', { institutionId: id }, out.token)).status, 201);
  assert.deepEqual([(await bell(owner)).items[0].title, (await bell(owner)).items[0].kind, (await bell(tea)).items.filter((n) => n.kind === 'request').length], ['otto asked to join', 'request', 0]);
  const [request] = (await call('GET', `/institutions/${id}/requests`, undefined, owner.token)).data;
  await call('POST', `/institutions/${id}/requests/${request._id}/approve`, {}, owner.token);
  assert.deepEqual([(await bell(out)).items[0].title, (await bell(out)).items[0].link], ['You are in Oak School', { screen: 'space', params: { id } }]);

  // Reading: some, or all. Only one's own.
  mine = await bell(s1);
  assert.equal(mine.unread, 5);
  assert.equal((await call('POST', '/notifications/read', { ids: [mine.items[0]._id, (await bell(s2)).items[0]._id] }, s1.token)).data.unread, 4);
  assert.equal((await bell(s2)).items[0].read, false);
  assert.equal((await call('POST', '/notifications/read', {}, s1.token)).data.unread, 0);
  assert.deepEqual([(await bell(s1)).items.every((n) => n.read), (await call('GET', '/chat/unread', undefined, s2.token)).data.notifications], [true, 4]);
  assert.equal((await call('GET', '/notifications')).status, 401);
});

test('push: a closed phone hears chats and notifications until it signs out', async () => {
  const { pushTransport } = await import('../services/push.service');
  const sent: any[] = [];
  pushTransport.deliver = async (messages) => void sent.push(...messages);
  const quiet = () => new Promise((r) => setTimeout(r, 150));
  const [a, b] = [await signUp('pusha'), await signUp('pushb')];
  const phone = 'ExponentPushToken[bbbbbbbbbbbbbbbbbbbbbb]';

  assert.equal((await call('PUT', '/notifications/push', { token: phone })).status, 401);
  assert.equal((await call('PUT', '/notifications/push', { token: 'not-a-token' }, b.token)).data.on, false);
  assert.equal((await call('PUT', '/notifications/push', { token: phone }, b.token)).data.on, true);

  // A message reaches the other person's phone, never the sender's, and says which chat to open.
  await User.updateMany({ _id: { $in: [a.id, b.id] } }, { 'chatSettings.messageMe': 'Everyone' });
  const chat = await call('POST', '/chat/conversations/direct', { userId: b.id }, a.token);
  assert.equal(chat.status, 200, chat.raw);
  assert.equal((await call('POST', `/chat/conversations/${chat.data._id}/messages`, { text: 'Are you coming?' }, a.token)).status, 201);
  await quiet();
  assert.equal(sent.length, 1);
  // From a stranger: nothing of what they wrote, or who they are, is on the locked phone.
  assert.deepEqual([sent[0].to, sent[0].title, sent[0].body, sent[0].channelId], [phone, 'New message request', '', 'messages']);
  assert.ok(!JSON.stringify(sent[0]).includes('coming') && !JSON.stringify(sent[0]).includes('pusha'));

  // Once accepted it carries the name and the words, and says which chat to open.
  await call('POST', `/chat/conversations/${chat.data._id}/accept`, {}, b.token);
  await call('POST', `/chat/conversations/${chat.data._id}/messages`, { text: 'See you at five' }, a.token);
  await quiet();
  assert.deepEqual([sent[1].title, sent[1].body, sent[1].data], ['pusha', 'See you at five', { screen: 'conversation', params: { id: chat.data._id } }]);
  sent.pop();

  // A muted chat stays silent.
  assert.equal((await call('PUT', `/chat/conversations/${chat.data._id}/mute`, { until: 'always' }, b.token)).data.muted, true);
  await call('POST', `/chat/conversations/${chat.data._id}/messages`, { text: 'Hello?' }, a.token);
  await quiet();
  assert.equal(sent.length, 1);

  // The same phone signing in as someone else stops hearing for the first account.
  const a2 = await call('POST', '/auth/login', { identifier: a.email, password: PASSWORD, birthDate: '2000-01-01', agree: true });
  assert.equal((await call('PUT', '/notifications/push', { token: phone }, a2.data.token)).data.on, true);
  const { NotifyService } = await import('../services/notify.service');
  await NotifyService.send([b.id], { kind: 'platform', title: 'For b' });
  await quiet();
  assert.equal(sent.length, 1);
  await NotifyService.send([a.id], { kind: 'platform', title: 'For a', body: 'Hello', screen: 'notifications' });
  await quiet();
  assert.deepEqual([sent.length, sent[1].to, sent[1].title, sent[1].channelId], [2, phone, 'For a', 'default']);

  // Signing out ends it.
  assert.equal((await call('POST', '/auth/logout', {}, a2.data.token)).status, 200);
  await NotifyService.send([a.id], { kind: 'platform', title: 'After sign-out' });
  await quiet();
  assert.equal(sent.length, 2);
});
