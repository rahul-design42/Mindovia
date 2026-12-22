/*
 * The answers of a running exam that are not on the server yet.
 *
 * Every answer goes into this queue first and is written to the device, so it survives the app being closed. It leaves
 * the queue only when the server has confirmed it, or has definitely refused it. Anything else (no internet, a busy
 * or restarting server, a Wi-Fi sign-in page answering in its place) means: keep it and try again.
 *
 * No part of React or the phone is used here; the screen gives it how to send, where to keep, and the time.
 */

export type Answer = { selected: string[]; text: string; flagged: boolean };
/** `rev`: when it was given, by the server's clock. The server never replaces a newer answer with an older one. */
export type Queued = Answer & { rev: number };
export type SaveState = 'saved' | 'saving' | 'offline' | 'later';
export type Verdict = 'refused' | 'closed' | 'offline' | 'later';

/** What an error of a request means for what was sent. */
export function verdict(e: any): Verdict {
  const res = e?.response;
  if (!res) return e?.request || e?.code || e?.message === 'Network Error' ? 'offline' : 'later';
  // Only Mindoviaa's own answers count. A proxy or a Wi-Fi page can say 404 as well.
  if (res.data?.success !== false) return 'later';
  if (res.status === 409) return 'closed';
  return [400, 404, 413, 422].includes(res.status) ? 'refused' : 'later';
}

type Tools = {
  /** Sends one answer. Must fail unless the server confirmed it. */
  send: (questionId: string, answer: Queued) => Promise<void>;
  read: () => Promise<string | null>;
  /** Null removes it. */
  write: (value: string | null) => Promise<void>;
  /** The server's time. */
  now: () => number;
};

const MOST_WAIT = 30_000;

export class AnswerQueue {
  private items = new Map<string, Queued>();
  private running: Promise<'done' | 'closed' | 'wait'> | null = null;
  private writing: Promise<void> | null = null;
  private stale = false;
  private lastRev = 0;
  private failures = 0;
  private waitUntil = 0;
  private gone = false;
  private watchers = new Set<() => void>();
  /** Questions whose answer the server refused. */
  refused = new Set<string>();
  /** Times the exam screen was left that the server has not been told about. */
  leaves = 0;
  state: SaveState = 'saved';
  /** The last error, to be put into words for the student. */
  problem: unknown = null;

  private tools: Tools;
  constructor(tools: Tools) {
    this.tools = tools;
  }

  /** Calls back on every change of `state` or `refused`. Returns how to stop. */
  watch(tell: () => void) {
    this.watchers.add(tell);
    return () => {
      this.watchers.delete(tell);
    };
  }

  get size() {
    return this.items.size;
  }

  /** Takes up what an earlier run of the app left on this device. Answers the server has newer ones for are dropped. */
  async restore(onServer: Record<string, number>): Promise<Record<string, Answer>> {
    try {
      const kept = JSON.parse((await this.tools.read()) ?? 'null');
      for (const [id, a] of Object.entries<Queued>(kept?.answers ?? {})) {
        if (a && Number(a.rev) > (onServer[id] ?? 0)) this.items.set(id, { selected: a.selected ?? [], text: a.text ?? '', flagged: !!a.flagged, rev: a.rev });
        this.lastRev = Math.max(this.lastRev, Number(a?.rev) || 0);
      }
      this.leaves = Number(kept?.leaves) || 0;
    } catch {
      // Nothing usable was kept.
    }
    for (const rev of Object.values(onServer)) this.lastRev = Math.max(this.lastRev, rev);
    if (this.items.size) this.set_('saving');
    return Object.fromEntries([...this.items].map(([id, { selected, text, flagged }]) => [id, { selected, text, flagged }]));
  }

  set(questionId: string, answer: Answer) {
    this.lastRev = Math.max(this.lastRev + 1, this.tools.now());
    this.items.set(questionId, { ...answer, rev: this.lastRev });
    this.refused.delete(questionId);
    // While waiting for the connection it goes on saying so.
    if (this.state === 'saved') this.set_('saving');
    void this.save();
  }

  setLeaves(n: number) {
    this.leaves = Math.max(0, n);
    void this.save();
  }

  /**
   * Sends what is waiting, one after another. After a failure it waits a little longer each time, unless `force`.
   * done: everything is confirmed. closed: the exam has ended and takes no more. wait: something is still here.
   */
  drain(force = false): Promise<'done' | 'closed' | 'wait'> {
    if (this.running) return this.running;
    if (!this.items.size) return Promise.resolve('done');
    if (!force && Date.now() < this.waitUntil) return Promise.resolve('wait');
    this.running = this.run().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async run(): Promise<'done' | 'closed' | 'wait'> {
    while (this.items.size) {
      const [id, answer] = this.items.entries().next().value as [string, Queued];
      if (this.state !== 'offline' && this.state !== 'later') this.set_('saving');
      try {
        await this.tools.send(id, answer);
      } catch (e) {
        const what = verdict(e);
        this.problem = e;
        if (what === 'closed') return 'closed';
        if (what !== 'refused') {
          this.failures++;
          // Not all phones of a class at the same moment.
          this.waitUntil = Date.now() + Math.min(MOST_WAIT, 1000 * 2 ** Math.min(this.failures, 5)) * (0.7 + Math.random() * 0.6);
          this.set_(what);
          return 'wait';
        }
        if (this.items.get(id) === answer) this.refused.add(id);
      }
      this.failures = 0;
      this.waitUntil = 0;
      // Changed while it was on its way: the newer one is still to go.
      if (this.items.get(id) === answer) this.items.delete(id);
      if (this.state !== 'saving') this.set_('saving');
      void this.save();
    }
    this.problem = null;
    this.set_('saved');
    return 'done';
  }

  /** The exam is over: nothing needs keeping any more. */
  async clear() {
    this.gone = true;
    this.items.clear();
    this.leaves = 0;
    await this.writing;
    await this.tools.write(null).catch(() => {});
  }

  /** Resolves once the device has what is here now. */
  async save(): Promise<void> {
    this.stale = true;
    this.writing ??= (async () => {
      while (this.stale && !this.gone) {
        this.stale = false;
        const value = this.items.size || this.leaves ? JSON.stringify({ at: Date.now(), answers: Object.fromEntries(this.items), leaves: this.leaves }) : null;
        // A full device must not stop the exam: the answers are still sent from memory.
        await this.tools.write(value).catch(() => {});
      }
      this.writing = null;
    })();
    return this.writing;
  }

  private set_(state: SaveState) {
    this.state = state;
    this.watchers.forEach((tell) => tell());
  }
}
