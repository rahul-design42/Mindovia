import assert from 'node:assert/strict';
import { test } from 'node:test';

import { load } from './load.mjs';

const { AnswerQueue, verdict } = await load('../src/ui/answers.ts');

/* The queue against a server and a connection that fail in every way seen in a classroom. Run: npm test */

const reply = (status, data = { success: false }) => Object.assign(new Error(String(status)), { response: { status, data } });
const offline = () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const say = (text) => ({ selected: [text], text: '', flagged: false });

/** A device and a server. `fail` decides what happens to each request. */
const world = () => {
  const w = {
    device: null,
    server: new Map(),
    fail: (_n) => null,
    sent: 0,
    open: (time = () => Date.now()) =>
      new AnswerQueue({
        send: async (id, a) => {
          await new Promise((r) => setTimeout(r, 1));
          const e = w.fail(++w.sent);
          if (e) throw e;
          if ((w.server.get(id)?.rev ?? 0) < a.rev) w.server.set(id, structuredClone(a));
        },
        read: async () => w.device,
        write: async (v) => void (w.device = v),
        now: time,
      }),
    has: (id) => w.server.get(id)?.selected[0],
  };
  return w;
};

test('only a real refusal by Mindoviaa lets go of an answer', () => {
  const cases = [
    [offline(), 'offline'], [Object.assign(new Error('timeout'), { code: 'ECONNABORTED' }), 'offline'],
    [reply(409), 'closed'], [reply(400), 'refused'], [reply(404), 'refused'], [reply(413), 'refused'],
    [reply(429), 'later'], [reply(500), 'later'], [reply(502, '<html>'), 'later'], [reply(503), 'later'], [reply(401), 'later'], [reply(403), 'later'],
    // A sleeping host or a Wi-Fi page, not us.
    [reply(404, 'no-server'), 'later'], [reply(409, '<html>'), 'later'], [new Error('Not confirmed'), 'later'],
  ];
  for (const [e, want] of cases) assert.equal(verdict(e), want, String(e));
});

test('it never says saved while something is not', async () => {
  for (const e of [offline(), reply(429), reply(500), reply(502, 'x'), reply(401), new Error('Not confirmed')]) {
    const w = world();
    const q = w.open();
    const seen = [];
    q.watch(() => seen.push(q.state));
    w.fail = (n) => (n <= 3 ? e : null);
    q.set('a', say('B'));
    for (let i = 0; i < 3; i++) {
      assert.equal(await q.drain(true), 'wait');
      assert.notEqual(q.state, 'saved');
      assert.equal(q.size, 1);
    }
    assert.ok(!seen.includes('saved'));
    assert.equal(await q.drain(true), 'done');
    assert.deepEqual([q.state, q.size, w.has('a')], ['saved', 0, 'B']);
  }
});

test('after a failure it waits instead of asking every second', async () => {
  const w = world();
  const q = w.open();
  w.fail = () => reply(429);
  q.set('a', say('B'));
  await q.drain();
  for (let i = 0; i < 20; i++) assert.equal(await q.drain(), 'wait');
  assert.equal(w.sent, 1);
});

test('the app is killed: the answers are still there, unless the server has newer ones', async () => {
  const w = world();
  const q = w.open();
  w.fail = () => offline();
  q.set('a', say('A'));
  q.set('b', say('B'));
  q.setLeaves(2);
  await q.save();
  await q.drain();
  // A new start, with nothing in memory.
  w.fail = () => null;
  const again = w.open();
  const revA = JSON.parse(w.device).answers.a.rev;
  assert.deepEqual(await again.restore({ b: Date.now() + 99_999, c: 1 }), { a: say('A') });
  assert.deepEqual([again.size, again.leaves, again.state], [1, 2, 'saving']);
  assert.equal(await again.drain(), 'done');
  assert.deepEqual([w.has('a'), w.server.get('a').rev], ['A', revA]);
  again.setLeaves(0);
  await again.save();
  assert.equal(w.device, null, 'nothing is left behind');
  w.device = 'not json {';
  assert.deepEqual(await w.open().restore({}), {});
});

test('a change made while the old answer is on its way is sent too, and a clock set back does not matter', async () => {
  const w = world();
  let time = 1000;
  const q = w.open(() => time);
  q.set('a', say('A'));
  const going = q.drain();
  time = 10;
  q.set('a', say('B'));
  assert.equal(await going, 'done');
  assert.deepEqual([w.has('a'), q.size, q.state], ['B', 0, 'saved']);
  const r = w.open(() => 10);
  await r.restore({ a: 5000 });
  r.set('a', say('C'));
  await r.drain();
  assert.equal(w.has('a'), 'C');
});

test('a refused answer does not hold up the others, and is shown', async () => {
  const w = world();
  const q = w.open();
  w.fail = (n) => (n === 1 ? reply(400) : null);
  q.set('a', say('A'));
  q.set('b', say('B'));
  assert.equal(await q.drain(), 'done');
  assert.deepEqual([[...q.refused], w.has('b')], [['a'], 'B']);
  q.set('a', say('C'));
  await q.drain();
  assert.deepEqual([q.refused.size, w.has('a')], [0, 'C']);
});

test('the exam ends while answers wait: they are counted, not called saved', async () => {
  const w = world();
  const q = w.open();
  w.fail = () => reply(409);
  q.set('a', say('A'));
  q.set('b', say('B'));
  assert.deepEqual([await q.drain(), q.size], ['closed', 2]);
  await q.clear();
  assert.equal(w.device, null);
});

test('a bad hour: 200 changes, every other request failing somehow, two restarts', async () => {
  const w = world();
  let q = w.open();
  const last = {};
  const ways = [offline(), reply(500), reply(429), reply(502, ''), new Error('Not confirmed')];
  w.fail = (n) => (n % 2 ? ways[n % ways.length] : null);
  for (let i = 0; i < 200; i++) {
    const id = `q${i % 17}`;
    q.set(id, say((last[id] = `v${i}`)));
    if (i % 3 === 0) void q.drain(true);
    if (i % 5 === 0) await new Promise((r) => setTimeout(r, 2));
    if (i === 70 || i === 140) {
      await q.save();
      q = w.open();
      await q.restore(Object.fromEntries([...w.server].map(([k, a]) => [k, a.rev])));
    }
  }
  for (let i = 0; i < 200 && (await q.drain(true)) !== 'done'; i++);
  assert.equal(q.state, 'saved');
  for (const [id, v] of Object.entries(last)) assert.equal(w.has(id), v);
});
