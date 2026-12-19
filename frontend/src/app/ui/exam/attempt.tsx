import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Platform, View } from 'react-native';

import api, { errorText } from '@/services/api';
import { useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { examLock } from '@/ui/examlock';
import { mark, type PaperQuestion, plural, type SectionName, swap } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Field, Footer, IconButton, Option, Press, Row, Screen, T, Tabs, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

type Answer = { selected: string[]; text: string; flagged: boolean };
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
  sections: SectionName[];
  questions: PaperQuestion[];
  answers: ({ questionId: string } & Answer)[];
};

const EMPTY: Answer = { selected: [], text: '', flagged: false };
const answered = (a?: Answer) => !!a && (a.selected.length > 0 || !!a.text.trim());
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
  const [paper, setPaper] = useState<Paper>();
  if (data && !data.submitted && !paper) setPaper(data);
  useEffect(() => {
    if (data?.submitted && id) swap('result', { id });
  }, [data, id]);
  return (
    <Screen>
      {paper ? (
        <Taking paper={paper} />
      ) : (
        <Body top={40}>
          <Waiting error={id ? error : 'Open an exam from My exams.'} retry={reload} />
        </Body>
      )}
    </Screen>
  );
}

function Taking({ paper }: { paper: Paper }) {
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>(() =>
    Object.fromEntries(paper.answers.map((a) => [a.questionId, { selected: a.selected, text: a.text, flagged: a.flagged }])),
  );
  const [seen, setSeen] = useState<Set<string>>(() => new Set([paper.questions[0]?._id, ...paper.answers.map((a) => a.questionId)]));
  const [palette, setPalette] = useState(false);
  const [sure, setSure] = useState(false);
  const [status, setStatus] = useState<'saved' | 'saving' | 'waiting'>('saved');
  const [ending, setEnding] = useState(false);
  const [problem, setProblem] = useState('');
  // How often the exam screen has been left, and whether the student has been told about the latest time.
  const [left, setLeft] = useState(paper.left);
  const [warned, setWarned] = useState(true);
  const unsentLeaves = useRef(0);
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
  // The server's clock decides. This is how far this device's clock is from it.
  const [skew] = useState(() => new Date(paper.now).getTime() - Date.now());
  const timeLeft = () => new Date(paper.endsAt).getTime() - (Date.now() + skew);
  const [remaining, setRemaining] = useState(timeLeft);

  // Answers not yet on the server, newest value per question. Sent one after another, retried while offline.
  const unsent = useRef(new Map<string, Answer>());
  const sending = useRef(false);
  const over = useRef(false);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  const finish = useCallback(async () => {
    if (over.current) return;
    over.current = true;
    setEnding(true);
    for (let tries = 0; ; tries++) {
      try {
        for (const [questionId, a] of [...unsent.current]) {
          await api.put(`/exams/attempts/${paper._id}/answers/${questionId}`, a).catch((e) => {
            if (!e?.response) throw e; // offline: try the whole thing again
          });
          unsent.current.delete(questionId);
        }
        await api.post(`/exams/attempts/${paper._id}/submit`);
        return swap('result', { id: paper._id });
      } catch (e) {
        setProblem(errorText(e));
        if (tries >= 20) {
          over.current = false;
          return setEnding(false);
        }
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }, [paper._id]);

  const flush = useCallback(async () => {
    if (sending.current || over.current) return;
    sending.current = true;
    while (unsent.current.size && !over.current) {
      const [questionId, a] = unsent.current.entries().next().value as [string, Answer];
      setStatus('saving');
      try {
        await api.put(`/exams/attempts/${paper._id}/answers/${questionId}`, a);
        if (unsent.current.get(questionId) === a) unsent.current.delete(questionId);
      } catch (e: any) {
        if (e?.response?.status === 409) {
          sending.current = false;
          return swap('result', { id: paper._id }); // time ran out, or it was submitted elsewhere
        }
        if (e?.response) unsent.current.delete(questionId);
        else {
          setStatus('waiting');
          sending.current = false;
          return;
        }
      }
    }
    sending.current = false;
    if (!unsent.current.size) setStatus('saved');
  }, [paper._id]);

  // Tells the server about every time the screen was left. The server keeps the count and ends the exam at
  // the limit; what was missed while offline is sent as soon as the connection is back.
  const report = useCallback(async () => {
    while (unsentLeaves.current > 0 && !over.current) {
      try {
        const { data } = (
          await api.post(`/exams/attempts/${paper._id}/events`, {
            type: 'left_screen',
          })
        ).data;
        unsentLeaves.current--;
        setLeft(data.left);
        if (data.ended) return swap('result', { id: paper._id });
      } catch (e: any) {
        if (e?.response?.status === 409) return swap('result', { id: paper._id });
        if (e?.response) unsentLeaves.current--; // refused for another reason: do not keep trying
        return;
      }
    }
  }, [paper._id]);

  useEffect(() => {
    const tick = setInterval(() => {
      const ms = timeLeft();
      setRemaining(ms);
      if (ms <= 0) void finish();
      else {
        if (unsent.current.size) void flush();
        if (unsentLeaves.current) void report();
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
      unsentLeaves.current++;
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
  }, [finish, flush, report, pin, locking, paper._id, paper.watched]);

  const q = paper.questions[at];
  const mine = answers[q._id] ?? EMPTY;
  const change = (next: Answer, wait = 0) => {
    setAnswers((all) => ({ ...all, [q._id]: next }));
    unsent.current.set(q._id, next);
    setStatus('saving');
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
  const done = paper.questions.filter((x) => answered(answers[x._id])).length;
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
      <T size={13} lh={16} w={700} color={status === 'waiting' ? c.bad : c.soft}>
        {status === 'saved' ? '✓ Saved' : status === 'saving' ? 'Saving…' : 'No internet · will retry'}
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

  if (palette) {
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
              {problem ? (
                <T size={14} lh={18} w={600} color={c.bad} center>
                  {problem}
                </T>
              ) : null}
              {sure ? (
                <Row gap={10}>
                  <Button title="Keep going" flex onPress={() => setSure(false)} />
                  <Button title={ending ? 'Submitting…' : 'Yes, submit'} dark iconRight="check" flex off={ending} onPress={finish} />
                </Row>
              ) : (
                <Button title="Submit exam" dark iconRight="check" onPress={() => setSure(true)} />
              )}
              <T size={14} lh={18} w={600} color={c.soft} center>
                {total - done ? `${plural(total - done, 'question')} still unanswered` : 'Every question is answered'}
              </T>
            </Footer>
          }
        />
      </>
    );
  }

  return (
    <>
      {warning}
      {pinning}
      <Row
        gap={12}
        style={{
          paddingHorizontal: 20,
          paddingTop: 10,
          paddingBottom: 6,
          alignItems: 'flex-start',
        }}
      >
        <View style={{ flex: 1 }}>
          <T size={14} lh={18} w={600} color={c.soft} lines={1}>
            {[paper.title, paper.sections.length > 1 ? section?.title : ''].filter(Boolean).join(' · ')}
          </T>
          <T size={22} lh={28} w={800} heading>
            {`Question ${inSection.indexOf(q) + 1} `}
            <T size={22} lh={28} w={800} color={c.soft}>{`of ${inSection.length}`}</T>
          </T>
        </View>
        {timer}
      </Row>
      <Body top={8}>
        <Card pad={16} lift={5} gap={8}>
          <T size={17} lh={25} w={600}>
            {q.text}
          </T>
          <T size={13} lh={17} w={700} color={c.soft}>
            {`${mark(q.marks)} marks${q.negativeMarks ? ` · −${mark(q.negativeMarks)} if wrong` : ''}${q.type === 'MULTIPLE_CORRECT' ? ' · choose all that apply' : ''}`}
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
        ) : (
          <View style={{ gap: 10 }}>
            {q.options.map((o) => {
              const on = mine.selected.includes(o.key);
              return (
                <Option
                  key={o.key}
                  letter={o.key.toLowerCase()}
                  square={q.type === 'MULTIPLE_CORRECT'}
                  tone={on ? 'picked' : 'plain'}
                  icon={on ? 'check' : undefined}
                  onPress={() => pick(o.key)}
                >
                  {o.text}
                </Option>
              );
            })}
          </View>
        )}
        {ending ? (
          <T size={15} lh={20} w={700} center>
            Time is up. Submitting…
          </T>
        ) : null}
      </Body>
      <Footer gap={10}>
        <Button title={`${at + 1}/${total}`} icon="grid" label="All questions" onPress={() => setPalette(true)} />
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
          <Button title="Next" dark arrow flex onPress={() => goTo(at + 1)} />
        ) : (
          <Button title="Finish" dark iconRight="check" flex onPress={() => setPalette(true)} />
        )}
      </Footer>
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
    ['Answered', count((q) => answered(answers[q._id])), <Tile key="a" size={28} radius={8} bg={c.ink} />],
    ['Skipped', count((q) => seen.has(q._id) && !answered(answers[q._id])), <Tile key="s" size={28} radius={8} />],
    ['Not seen', count((q) => !seen.has(q._id)), <Tile key="n" size={28} radius={8} style={{ borderStyle: 'dashed', borderColor: c.soft }} />],
    ['Marked', count((q) => !!answers[q._id]?.flagged), <Tile key="m" size={28} radius={8} bg={c.pink} />],
  ];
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
            const filled = answered(a);
            const unseen = !seen.has(q._id);
            return (
              <Press
                key={q._id}
                label={`Question ${i - first + 1}`}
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
                <T size={17} lh={22} w={800} color={filled && !here ? c.white : c.ink}>
                  {i - first + 1}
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
      </Body>
      {footer}
    </>
  );
}
