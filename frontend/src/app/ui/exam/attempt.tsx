import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Platform, ScrollView, useWindowDimensions, View } from 'react-native';

import api, { errorText } from '@/services/api';
import { dropOldUnsent, unsentOf } from '@/services/keep';
import { useFresh, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { type Answer, AnswerQueue, verdict } from '@/ui/answers';
import { examLock } from '@/ui/examlock';
import { letterAt, marksLine, numberOf, type Passage, type PaperQuestion, plural, type SectionName, swap } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Field, Footer, IconButton, Option, Press, Row, Screen, T, Tabs, Tile } from '@/ui/kit';
import { NumberField, OptionText, PassageCard, passageOf, picturesOf, Preload, QuestionText } from '@/ui/question';
import { c, shadow } from '@/ui/theme';
import { optionOf, useKeys, useWide } from '@/ui/wide';

type Paper = {
  _id: string;
  submitted: boolean;
  title: string;
  endsAt: string;
  now: string;
  /** An institution exam: leaving the screen is counted, and at `leaveLimit` (when above 0) the exam ends. */
  watched: boolean;
  left: number;
  leaveLimit: number;
  sections: (SectionName & { attempt?: number | null })[];
  questions: PaperQuestion[];
  passages: Passage[];
  answers: ({ questionId: string; rev?: number } & Answer)[];
};
/** An exam ready to be taken: the paper, the answers so far, and the queue that sends new ones. */
type Ready = { paper: Paper; queue: AnswerQueue; answers: Record<string, Answer>; skew: number };

/** Shorter than the app's usual wait: a lost request is sent again instead. */
const SEND_MS = 20_000;
const MOST_TRIES = 20;
const EMPTY: Answer = { selected: [], text: '', flagged: false };
const answered = (q: PaperQuestion, a?: Answer) => !!a && (a.selected.length > 0 || (q.type === 'NUMERIC' ? /\d/.test(a.text) : !!a.text.trim()));
const nth = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
};

/** Design 25: Exam attempt, with the question palette */
export default function AttemptScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<Paper>(id ? `/exams/attempts/${id}` : null);
  // Keep the first copy: the answers live on this screen from then on.
  const [ready, setReady] = useState<Ready>();
  const [lost, setLost] = useState(0);
  const opened = useRef(false);
  const kept = useRef<AnswerQueue>(undefined);

  /** The exam is closed. `unsent`: answers that did not reach the server before that. */
  const onEnded = useCallback(
    (unsent: number) => {
      if (!id) return;
      void kept.current?.clear();
      if (unsent) setLost(unsent);
      else swap('result', { id });
    },
    [id],
  );
  useEffect(() => {
    if (!data || !id || opened.current) return;
    opened.current = true;
    void (async () => {
      const skew = data.submitted ? 0 : new Date(data.now).getTime() - Date.now();
      const queue = new AnswerQueue({
        ...unsentOf(id),
        now: () => Date.now() + skew,
        send: async (questionId, answer) => {
          const res = await api.put(`/exams/attempts/${id}/answers/${questionId}`, answer, { timeout: SEND_MS });
          // A Wi-Fi sign-in page answers "fine" too. Only this is the server's word.
          if (res.data?.data?.saved !== true) throw new Error('Not confirmed');
        },
      });
      kept.current = queue;
      const unsent = await queue.restore(Object.fromEntries((data.answers ?? []).map((a) => [a.questionId, a.rev ?? 0])));
      if (data.submitted) return onEnded(queue.size);
      const answers = Object.fromEntries(data.answers.map((a) => [a.questionId, { selected: a.selected, text: a.text, flagged: a.flagged }]));
      setReady({ paper: data, queue, answers: { ...answers, ...unsent }, skew });
      void dropOldUnsent();
    })();
  }, [data, id, onEnded]);
  // Links to pictures end after an hour or two, and an exam can be longer.
  const links = useCallback(async () => {
    if (!id || !opened.current) return;
    const fresh: Paper | undefined = await api.get(`/exams/attempts/${id}`).then(
      (r) => r.data.data,
      () => undefined,
    );
    if (fresh && !fresh.submitted) setReady((r) => (r ? { ...r, paper: { ...r.paper, questions: fresh.questions, passages: fresh.passages } } : r));
  }, [id]);
  useFresh(links);
  return (
    <Screen>
      <Confirm
        open={lost > 0}
        title={`${plural(lost, 'answer')} did not reach us`}
        text="The exam had already ended when your phone was back online."
        yes="See the result"
        onNo={() => {
          setLost(0);
          if (id) swap('result', { id });
        }}
      />
      {ready ? (
        <Taking {...ready} onEnded={onEnded} />
      ) : (
        <Body top={40}>
          <Waiting error={id ? error : 'Open an exam from My exams.'} retry={reload} />
        </Body>
      )}
    </Screen>
  );
}

function Taking({ paper, queue, answers: before, skew, onEnded }: Ready & { onEnded: (unsent: number) => void }) {
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState(before);
  const [seen, setSeen] = useState<Set<string>>(() => new Set([paper.questions[0]?._id, ...Object.keys(before)]));
  const [palette, setPalette] = useState(false);
  const [sure, setSure] = useState(false);
  const [status, setStatus] = useState(queue.state);
  const [refused, setRefused] = useState(0);
  const [ending, setEnding] = useState(false);
  const [problem, setProblem] = useState('');
  // How often the exam screen has been left, and whether the student has been told about the latest time.
  const [left, setLeft] = useState(() => paper.left + queue.leaves);
  const [warned, setWarned] = useState(true);
  const reporting = useRef(false);
  const lastLeave = useRef(0);
  // Where the phone can pin the app (the Android app, not Expo Go), an institution exam is taken pinned.
  const locking = paper.watched && examLock.available;
  const [pinned, setPinned] = useState(true);
  const wasPinned = useRef(false);
  const pinAsked = useRef(0);
  const pin = useCallback(() => {
    pinAsked.current = Date.now();
    setPinned(true);
    void examLock.lock();
  }, []);
  // The server's clock decides. `skew` is how far this device's clock is from it.
  const endsAt = useRef(new Date(paper.endsAt).getTime());
  const timeLeft = () => endsAt.current - (Date.now() + skew);
  const [remaining, setRemaining] = useState(() => new Date(paper.endsAt).getTime() - (Date.now() + skew));

  const over = useRef(false);
  /** The student went back to the exam while it could not be submitted, or closed the screen. */
  const stop = useRef(false);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  /** Submits, once every answer is confirmed. While something stands in the way it goes on trying. */
  const finish = useCallback(async () => {
    if (over.current) return;
    over.current = true;
    stop.current = false;
    clearTimeout(typing.current);
    setEnding(true);
    for (let tries = 0; ; tries++) {
      let problem: unknown = null;
      // One that is already being sent is waited for; then the rest goes.
      await queue.drain(true);
      const sent = await queue.drain(true);
      if (sent === 'closed') return onEnded(queue.size);
      if (sent === 'done') {
        try {
          const { data } = await api.post(`/exams/attempts/${paper._id}/submit`, undefined, { timeout: SEND_MS });
          if (data?.data?.attemptId === paper._id) return onEnded(0);
        } catch (e) {
          problem = e;
          if (verdict(e) === 'refused') tries = MOST_TRIES;
        }
      } else problem = queue.problem;
      if (!open.current) return; // what is not sent stays on the device for the next time
      setProblem(errorText(problem ?? {}));
      for (let i = 0; i < 10 && !stop.current; i++) await new Promise((r) => setTimeout(r, 300));
      if (!open.current) return;
      if (tries >= MOST_TRIES || stop.current) {
        // Back to the exam. If the time is over, the clock below starts this again.
        over.current = false;
        setProblem('');
        return setEnding(false);
      }
    }
  }, [paper._id, queue, onEnded]);

  const flush = useCallback(async () => {
    if (over.current) return;
    if ((await queue.drain()) === 'closed' && !over.current) {
      over.current = true;
      onEnded(queue.size); // time ran out, or it was submitted elsewhere
    }
  }, [queue, onEnded]);

  const asking = useRef(false);
  /** A teacher can give more time while the exam runs. */
  const askClock = useCallback(async () => {
    const { data } = (await api.get(`/exams/attempts/${paper._id}/clock`, { timeout: 8000 })).data;
    const end = new Date(data?.endsAt).getTime();
    if (data?.submitted === false && Number.isFinite(end)) endsAt.current = end;
  }, [paper._id]);
  /** The clock here is at zero: submitted, unless more time was given that this phone has not heard of. */
  const timeUp = useCallback(async () => {
    if (asking.current || over.current) return;
    asking.current = true;
    await askClock().catch(() => {});
    asking.current = false;
    if (open.current && endsAt.current - (Date.now() + skew) <= 0) void finish();
  }, [askClock, finish, skew]);

  // Tells the server about every time the screen was left. The server keeps the count and ends the exam at
  // the limit; what was missed while offline is sent as soon as the connection is back.
  const report = useCallback(async () => {
    if (reporting.current) return;
    reporting.current = true;
    while (queue.leaves > 0 && !over.current) {
      try {
        const { data } = (await api.post(`/exams/attempts/${paper._id}/events`, { type: 'left_screen' }, { timeout: SEND_MS })).data;
        if (typeof data?.left !== 'number') break;
        queue.setLeaves(queue.leaves - 1);
        setLeft(data.left + queue.leaves);
        if (data.ended) {
          over.current = true;
          onEnded(queue.size);
        }
      } catch (e) {
        const what = verdict(e);
        if (what === 'closed') {
          over.current = true;
          onEnded(queue.size);
        }
        if (what !== 'refused') break; // told again a little later
        queue.setLeaves(queue.leaves - 1);
      }
    }
    reporting.current = false;
  }, [paper._id, queue, onEnded]);

  // What the queue says is what the student sees.
  useEffect(() => {
    const read = () => {
      setStatus(queue.state);
      setRefused(queue.refused.size);
    };
    read();
    return queue.watch(read);
  }, [queue]);

  useEffect(() => {
    let ticks = 0;
    // Not every phone of a class in the same second.
    let minute = Math.floor(Math.random() * 60);
    const tick = setInterval(() => {
      const ms = timeLeft();
      setRemaining(ms);
      if (ms <= 0) void timeUp();
      else {
        if (++minute % 60 === 0) void askClock().catch(() => {});
        if (queue.size) void flush();
        // Not every second while there is no connection.
        if (queue.leaves && ++ticks % 5 === 0) void report();
      }
      if (locking && !over.current) {
        const now = examLock.isPinned();
        // The pin was undone with the phone's buttons: that is leaving the exam.
        if (wasPinned.current && !now) leave();
        wasPinned.current = now;
        // The phone takes a moment to pin, and asks the student first.
        setPinned(now || Date.now() - pinAsked.current < 4000);
      }
    }, 1000);
    // Leaving means another app or the home screen on a phone, and another tab or window in a browser.
    const leave = () => {
      if (!paper.watched || over.current || Date.now() - lastLeave.current < 1500) return;
      lastLeave.current = Date.now();
      queue.setLeaves(queue.leaves + 1);
      setLeft((n) => n + 1);
      setWarned(false);
      void report();
    };
    const watching = AppState.addEventListener('change', (state) => state === 'background' && leave());
    // In an institution exam the back button does not leave the exam.
    const back = paper.watched ? BackHandler.addEventListener('hardwareBackPress', () => true) : null;
    if (locking) pin();
    const web = Platform.OS === 'web' && typeof document !== 'undefined';
    const hidden = () => document.visibilityState === 'hidden' && leave();
    if (web) {
      document.addEventListener('visibilitychange', hidden);
      window.addEventListener('blur', leave);
    }
    return () => {
      clearInterval(tick);
      watching.remove();
      back?.remove();
      if (locking) void examLock.unlock();
      if (web) {
        document.removeEventListener('visibilitychange', hidden);
        window.removeEventListener('blur', leave);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUp, askClock, flush, report, pin, locking, queue, paper._id, paper.watched]);

  const q = paper.questions[at];
  const mine = answers[q._id] ?? EMPTY;
  const change = (next: Answer, wait = 0) => {
    if (over.current) return; // being submitted
    setAnswers((all) => ({ ...all, [q._id]: next }));
    queue.set(q._id, next);
    clearTimeout(typing.current);
    if (wait) typing.current = setTimeout(() => void flush(), wait);
    else void flush();
  };
  const pick = (key: string) => {
    if (q.type === 'SINGLE_CORRECT') change({ ...mine, selected: mine.selected[0] === key ? [] : [key] });
    else
      change({
        ...mine,
        selected: mine.selected.includes(key) ? mine.selected.filter((k) => k !== key) : [...mine.selected, key].sort(),
      });
  };
  const goTo = (i: number) => {
    setAt(i);
    setSeen((old) => new Set(old).add(paper.questions[i]._id));
    setPalette(false);
    setSure(false);
  };

  const total = paper.questions.length;
  const wide = useWide();
  // On a small phone, or with large letters, the words on the buttons need the room of the icons.
  const { width, fontScale } = useWindowDimensions();
  const tight = width / fontScale < 350;
  useKeys((key) => {
    if (ending || (palette && !wide)) return false;
    const to = key === 'ArrowRight' ? at + 1 : key === 'ArrowLeft' ? at - 1 : -1;
    if (to >= 0 && to < total) {
      goTo(to);
      return true;
    }
    const i = q.type === 'SINGLE_CORRECT' || q.type === 'MULTIPLE_CORRECT' ? optionOf(key, q.options.length) : -1;
    if (i < 0) return false;
    pick(q.options[i].key);
    return true;
  });
  const pictures = useMemo(() => picturesOf(paper.questions, paper.passages), [paper]);
  const done = paper.questions.filter((x) => answered(x, answers[x._id])).length;
  const section = paper.sections.find((s) => s._id === q.sectionId);
  // Numbers start again at 1 in every section.
  const inSection = paper.questions.filter((x) => x.sectionId === q.sectionId);
  const timer = (
    <View style={{ alignItems: 'flex-end', gap: 4 }}>
      <Row
        gap={8}
        style={{
          height: 40,
          paddingHorizontal: 12,
          borderRadius: 20,
          borderWidth: 2.5,
          borderColor: c.ink,
          backgroundColor: remaining < 60_000 ? c.coral : c.white,
        }}
      >
        <Icon name="clock" size={18} stroke={2.5} />
        <T size={17} lh={22} w={800}>
          {clock(remaining)}
        </T>
      </Row>
      <T size={13} lh={16} w={700} color={refused || status === 'offline' || status === 'later' ? c.bad : c.soft}>
        {status === 'offline'
          ? 'No internet · will retry'
          : status === 'later'
            ? 'Not saved yet · will retry'
            : status === 'saving'
              ? 'Saving…'
              : refused
                ? `${plural(refused, 'answer')} not saved`
                : '✓ Saved'}
      </T>
    </View>
  );

  const remainingLeaves = paper.leaveLimit - left;
  const warning = (
    <Confirm
      open={!warned && !ending}
      title="You left the exam screen"
      text={
        !paper.leaveLimit
          ? 'Your teacher can see how often this happens.'
          : remainingLeaves > 1
            ? `That is ${left} of ${paper.leaveLimit}. The exam ends the ${nth(paper.leaveLimit)} time.`
            : 'If you leave it once more, the exam ends.'
      }
      yes="Back to the exam"
      onNo={() => setWarned(true)}
    />
  );
  // Shown over everything until the student lets the phone pin the app again.
  const pinning = (
    <Confirm
      open={locking && !pinned && warned && !ending}
      title="Pin the exam to carry on"
      text="The clock keeps running."
      yes="Pin the exam"
      onNo={pin}
    />
  );

  const submit = (
    <>
      {problem ? (
        <T size={14} lh={18} w={600} color={c.bad} center>
          {problem}
        </T>
      ) : null}
      {sure ? (
        <Row gap={10}>
          <Button
            title="Keep going"
            flex
            onPress={() => {
              stop.current = true;
              setSure(false);
            }}
          />
          <Button title={ending ? 'Submitting…' : 'Yes, submit'} dark iconRight="check" flex off={ending} onPress={finish} />
        </Row>
      ) : (
        <Button title="Submit exam" dark iconRight="check" onPress={() => setSure(true)} />
      )}
      <T size={14} lh={18} w={600} color={c.soft} center>
        {total - done ? `${plural(total - done, 'question')} still unanswered` : 'Every question is answered'}
      </T>
    </>
  );

  if (palette && !wide) {
    return (
      <>
        {warning}
        {pinning}
        <Palette
          paper={paper}
          answers={answers}
          seen={seen}
          at={at}
          timer={timer}
          onPick={goTo}
          onClose={() => {
            setPalette(false);
            setSure(false);
          }}
          footer={
            <Footer column gap={8}>
              {submit}
            </Footer>
          }
        />
      </>
    );
  }

  const question = (
    <>
      <Row
        gap={12}
        style={{
          paddingHorizontal: 20,
          paddingTop: 10,
          paddingBottom: 6,
          alignItems: 'flex-start',
          ...(wide ? { width: '100%', maxWidth: 760, alignSelf: 'center', paddingTop: 28, paddingHorizontal: 32 } : null),
        }}
      >
        <View style={{ flex: 1 }}>
          <T size={14} lh={18} w={600} color={c.soft} lines={1}>
            {[paper.title, paper.sections.length > 1 ? section?.title : ''].filter(Boolean).join(' · ')}
          </T>
          <T size={22} lh={28} w={800} heading>
            {`Question ${numberOf(q, inSection)} `}
            {q.label ? null : <T size={22} lh={28} w={800} color={c.soft}>{`of ${inSection.length}`}</T>}
          </T>
        </View>
        {wide ? null : timer}
      </Row>
      <Preload pics={pictures} />
      <Body top={8}>
        <PassageCard key={q.passageId ?? 'none'} passage={passageOf(q, paper.passages)} />
        <Card pad={16} lift={5} gap={8}>
          <QuestionText key={q._id} q={q} />
          <T size={13} lh={17} w={700} color={c.soft}>
            {[marksLine(q), section?.attempt ? `answer any ${section.attempt} of ${inSection.length}` : ''].filter(Boolean).join(' · ')}
          </T>
        </Card>
        {q.type === 'DESCRIPTIVE' ? (
          <Field
            key={q._id}
            accessibilityLabel="Your answer"
            placeholder="Write your answer"
            value={mine.text}
            onChangeText={(text) => change({ ...mine, text }, 800)}
            multiline
            maxLength={20000}
            boxStyle={{ minHeight: 220, paddingVertical: 12 }}
          />
        ) : q.type === 'NUMERIC' ? (
          <NumberField key={q._id} value={mine.text} onChange={(text) => change({ ...mine, selected: [], text }, 800)} />
        ) : (
          <View style={{ gap: 10 }}>
            {q.options.map((o, i) => {
              const on = mine.selected.includes(o.key);
              return (
                <Option
                  key={o.key}
                  letter={letterAt(i)}
                  square={q.type === 'MULTIPLE_CORRECT'}
                  tone={on ? 'picked' : 'plain'}
                  icon={on ? 'check' : undefined}
                  onPress={() => pick(o.key)}
                >
                  <OptionText o={o} />
                </Option>
              );
            })}
          </View>
        )}
        {ending ? (
          <T size={15} lh={20} w={700} center>
            {remaining <= 0 ? 'Time is up. Submitting…' : 'Submitting…'}
          </T>
        ) : null}
        {problem && ending ? (
          <T size={14} lh={18} w={600} color={c.bad} center>
            {problem}
          </T>
        ) : null}
      </Body>
      <Footer gap={10}>
        {wide ? null : <Button title={`${at + 1}/${total}`} icon={tight ? undefined : 'grid'} label="All questions" onPress={() => setPalette(true)} />}
        <IconButton
          icon="flag"
          label={mine.flagged ? 'Remove mark' : 'Mark to come back to'}
          bg={mine.flagged ? c.pink : c.white}
          onPress={() => change({ ...mine, flagged: !mine.flagged })}
          style={{ borderRadius: 14 }}
        />
        <IconButton
          icon="back"
          label="Previous question"
          onPress={at > 0 ? () => goTo(at - 1) : undefined}
          style={{ borderRadius: 14, opacity: at > 0 ? 1 : 0.4 }}
        />
        {at < total - 1 ? (
          <Button title="Next" dark arrow={!tight} flex onPress={() => goTo(at + 1)} />
        ) : (
          <Button title="Finish" dark iconRight={tight ? undefined : 'check'} flex onPress={() => (wide ? setSure(true) : setPalette(true))} />
        )}
      </Footer>
    </>
  );
  // In a wide window every question stands beside the one being answered.
  return (
    <>
      {warning}
      {pinning}
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={{ flex: 1, minWidth: 0 }}>{question}</View>
          <View style={{ width: 352, backgroundColor: c.white, borderLeftWidth: 2.5, borderColor: c.ink }}>
            <View style={{ paddingHorizontal: 22, paddingTop: 24, paddingBottom: 8, alignItems: 'flex-end' }}>{timer}</View>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 16, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 20 }}>
              <Squares key={q.sectionId} paper={paper} answers={answers} seen={seen} at={at} onPick={goTo} />
            </ScrollView>
            <View style={{ gap: 8, paddingHorizontal: 22, paddingTop: 14, paddingBottom: 22, borderTopWidth: 2, borderColor: c.line }}>{submit}</View>
          </View>
        </View>
      ) : (
        question
      )}
    </>
  );
}

function Palette({
  paper,
  answers,
  seen,
  at,
  timer,
  onPick,
  onClose,
  footer,
}: {
  paper: Paper;
  answers: Record<string, Answer>;
  seen: Set<string>;
  at: number;
  timer: React.ReactNode;
  onPick: (i: number) => void;
  onClose: () => void;
  footer: React.ReactNode;
}) {
  return (
    <>
      <Row gap={12} style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 6 }}>
        <T size={24} lh={30} w={800} heading style={{ flex: 1 }}>
          All questions
        </T>
        {timer}
        <IconButton icon="close" label="Back to the question" onPress={onClose} />
      </Row>
      <Body top={8}>
        <Squares paper={paper} answers={answers} seen={seen} at={at} onPick={onPick} />
      </Body>
      {footer}
    </>
  );
}

/** How many are done, and a square for every question. */
function Squares({ paper, answers, seen, at, onPick }: { paper: Paper; answers: Record<string, Answer>; seen: Set<string>; at: number; onPick: (i: number) => void }) {
  const sections = paper.sections.filter((s) => paper.questions.some((q) => q.sectionId === s._id));
  const [tab, setTab] = useState(
    Math.max(
      0,
      sections.findIndex((s) => s._id === paper.questions[at].sectionId),
    ),
  );
  const count = (test: (q: PaperQuestion) => boolean) => paper.questions.filter(test).length;
  const first = paper.questions.findIndex((q) => q.sectionId === sections[tab]?._id);
  const counts: [string, number, React.ReactNode][] = [
    ['Answered', count((q) => answered(q, answers[q._id])), <Tile key="a" size={28} radius={8} bg={c.ink} />],
    ['Skipped', count((q) => seen.has(q._id) && !answered(q, answers[q._id])), <Tile key="s" size={28} radius={8} />],
    ['Not seen', count((q) => !seen.has(q._id)), <Tile key="n" size={28} radius={8} style={{ borderStyle: 'dashed', borderColor: c.soft }} />],
    ['Marked', count((q) => !!answers[q._id]?.flagged), <Tile key="m" size={28} radius={8} bg={c.pink} />],
  ];
  return (
    <>
      <Card lift={5} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
        {counts.map(([title, n, swatch]) => (
          <Row key={title} gap={10} style={{ width: '50%' }}>
            {swatch}
            <View>
              <T size={17} lh={20} w={800}>
                {n}
              </T>
              <T size={13} lh={16} w={600} color={c.soft}>
                {title}
              </T>
            </View>
          </Row>
        ))}
      </Card>
      {sections.length > 1 ? <Tabs items={sections.map((s) => s.title)} initial={tab} onChange={setTab} /> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {paper.questions.map((q, i) => {
          if (q.sectionId !== sections[tab]?._id) return null;
          const a = answers[q._id];
          const here = i === at;
          const filled = answered(q, a);
          const unseen = !seen.has(q._id);
          return (
            <Press
              key={q._id}
              label={`Question ${q.label ?? i - first + 1}`}
              onPress={() => onPick(i)}
              style={[
                {
                  width: 56,
                  height: 50,
                  borderRadius: 14,
                  borderWidth: 2.5,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                {
                  borderColor: unseen && !here ? c.soft : c.ink,
                  borderStyle: unseen && !here ? 'dashed' : 'solid',
                },
                {
                  backgroundColor: here ? c.yellow : filled ? c.ink : 'transparent',
                },
                here && shadow(3),
              ]}
            >
              <T size={(q.label?.length ?? 0) > 3 ? 14 : 17} lh={22} w={800} color={filled && !here ? c.white : c.ink}>
                {q.label?.replace(' ', '') ?? i - first + 1}
              </T>
              {a?.flagged ? (
                <View
                  style={{
                    position: 'absolute',
                    top: -8,
                    right: -8,
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    borderWidth: 2,
                    borderColor: c.ink,
                    backgroundColor: c.pink,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name="flag" size={11} stroke={3} />
                </View>
              ) : null}
            </Press>
          );
        })}
      </View>
    </>
  );
}
