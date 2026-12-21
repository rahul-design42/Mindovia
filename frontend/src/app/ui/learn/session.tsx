import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import api, { errorText } from '@/services/api';
import { Note, useAction, Waiting } from '@/ui/data';
import { letterAt, type Passage, type PaperQuestion, plural, rightText } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { back, Body, Button, Card, Footer, Header, IconButton, Option, Row, Screen, T, Tag } from '@/ui/kit';
import { Words } from '@/ui/maths';
import { NumberField, OptionText, PassageCard, passageOf, QuestionText } from '@/ui/question';
import { c } from '@/ui/theme';
import { optionOf, useKeys } from '@/ui/wide';

type Q = PaperQuestion & { subject: string; topic: string; bookmarked: boolean };
type Checked = { state: 'right' | 'wrong' | 'skipped'; correct: string[]; also: string[][]; explanation: string };
const SECONDS = 60;

/**
 * One sitting of practice or revision: a question, the answer checked at once, then the next.
 * Params: from ('practice' with subject, topics, count, missed, timed; or 'due', 'mistakes', 'bookmarks'), or q for one question.
 */
export default function SessionScreen() {
  const p = useLocalSearchParams<{ from?: string; subject?: string; topics?: string; count?: string; missed?: string; timed?: string; q?: string }>();
  const practice = !p.q && (p.from ?? 'practice') === 'practice';
  const title = practice ? 'Practice' : 'Revision';
  const [round, setRound] = useState(0);
  const [got, setGot] = useState<{ round: number; questions?: Q[]; passages?: Passage[]; error?: string }>({ round: -1 });
  const load = useCallback(async () => {
    setGot({ round });
    try {
      const res = await api.post('/practice/session', {
        from: p.from,
        questionId: p.q,
        subject: p.subject,
        topics: p.topics ? p.topics.split('\n') : [],
        count: Number(p.count),
        missedOnly: !!p.missed,
      });
      setGot({ round, questions: res.data.data.questions, passages: res.data.data.passages });
    } catch (e) {
      setGot({ round, error: errorText(e) });
    }
  }, [round, p.from, p.q, p.subject, p.topics, p.count, p.missed]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Screen>
      {got.round === round && got.questions ? (
        <Sitting key={round} title={title} questions={got.questions} passages={got.passages ?? []} timed={!!p.timed} onAgain={practice ? () => setRound(round + 1) : undefined} />
      ) : (
        <>
          <Header title={title} />
          <Body>
            <Waiting error={got.round === round ? got.error : undefined} retry={load} />
          </Body>
        </>
      )}
    </Screen>
  );
}

function Sitting({ title, questions, passages, timed, onAgain }: { title: string; questions: Q[]; passages: Passage[]; timed: boolean; onAgain?: () => void }) {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [number, setNumber] = useState('');
  const [checked, setChecked] = useState<Checked | null>(null);
  const [tally, setTally] = useState({ right: 0, wrong: 0, skipped: 0 });
  const [done, setDone] = useState(false);
  const [kept, setKept] = useState<Record<string, boolean>>({});
  const [left, setLeft] = useState(SECONDS);
  const { busy, error, run } = useAction();
  const q = questions[at];
  const many = q.type === 'MULTIPLE_CORRECT';
  const bookmarked = kept[q._id] ?? q.bookmarked;

  const numeric = q.type === 'NUMERIC';
  const check = (selected: string[], skip = false) =>
    run(async () => {
      const res = await api.post('/practice/answers', { questionId: q._id, selected, text: skip ? '' : number });
      const result: Checked = res.data.data;
      setChecked(result);
      setTally((t) => ({ ...t, [result.state]: t[result.state] + 1 }));
    });
  // When the minute is up, what is chosen so far is the answer.
  const timeUp = useRef(() => {});
  // Half a number is no answer.
  timeUp.current = () => void check(picked, !/\d/.test(number));
  useEffect(() => {
    if (!timed || checked || done) return;
    setLeft(SECONDS);
    const tick = setInterval(
      () =>
        setLeft((s) => {
          if (s === 1) timeUp.current();
          return Math.max(0, s - 1);
        }),
      1000,
    );
    return () => clearInterval(tick);
  }, [timed, at, checked, done]);

  const pick = (key: string) => setPicked(many ? (picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key]) : [key]);
  const next = () => {
    if (at === questions.length - 1) return setDone(true);
    setAt(at + 1);
    setPicked([]);
    setNumber('');
    setChecked(null);
  };
  useKeys((key) => {
    if (done || checked) {
      if (!done && checked && key === 'ArrowRight') next();
      return !done && !!checked && key === 'ArrowRight';
    }
    const i = optionOf(key, q.options.length);
    if (i < 0) return false;
    pick(q.options[i].key);
    return true;
  });
  const keep = () => {
    setKept((k) => ({ ...k, [q._id]: !bookmarked }));
    api.put(`/practice/bookmarks/${q._id}`, { on: !bookmarked }).catch(() => setKept((k) => ({ ...k, [q._id]: bookmarked })));
  };

  if (done) {
    const answered = tally.right + tally.wrong;
    return (
      <>
        <Header title={title} />
        <Body gap={16}>
          <Card bg={c.yellow} pad={18} lift={5} gap={4}>
            <T size={15} lh={20} w={700}>
              You got
            </T>
            <T size={34} lh={40} w={800}>
              {tally.right} of {questions.length} right
            </T>
            {answered ? (
              <T size={15} lh={20} w={600}>
                {Math.round((tally.right / answered) * 100)}% of the ones you answered
              </T>
            ) : null}
          </Card>
          <Row gap={12}>
            {(
              [
                ['Right', tally.right, c.green],
                ['Wrong', tally.wrong, c.coral],
                ['Skipped', tally.skipped, c.white],
              ] as const
            ).map(([name, value, bg]) => (
              <Card key={name} bg={bg} flex pad={[10, 12]} lift={3}>
                <T size={14} lh={18} w={700}>
                  {name}
                </T>
                <T size={24} lh={30} w={800}>
                  {value}
                </T>
              </Card>
            ))}
          </Row>
        </Body>
        <Footer>
          {onAgain ? <Button title="Go again" flex onPress={onAgain} /> : null}
          <Button title="Done" dark iconRight="check" flex onPress={back} />
        </Footer>
      </>
    );
  }

  return (
    <>
      <Header
        title={title}
        subtitle={[`Question ${at + 1} of ${questions.length}`, q.topic || q.subject].filter(Boolean).join(' · ')}
        right={
          <Row gap={8}>
            {timed && !checked ? (
              <Row
                gap={5}
                accessibilityLabel={plural(left, 'second')}
                style={{
                  height: 40,
                  paddingHorizontal: 10,
                  borderRadius: 20,
                  borderWidth: 2.5,
                  borderColor: c.ink,
                  backgroundColor: left <= 10 ? c.coral : c.white,
                }}
              >
                <Icon name="clock" size={17} stroke={2.5} />
                <T size={16} lh={20} w={800}>
                  {left}
                </T>
              </Row>
            ) : null}
            <IconButton icon="bookmark" label={bookmarked ? 'Remove bookmark' : 'Bookmark'} bg={bookmarked ? c.yellow : c.white} onPress={keep} />
          </Row>
        }
      />
      <Body>
        <View key={q._id} style={{ gap: 14 }}>
          {checked ? (
            <Row gap={8}>
              <Tag
                title={checked.state === 'right' ? 'Right' : checked.state === 'wrong' ? 'Wrong' : 'Skipped'}
                bg={checked.state === 'right' ? c.green : checked.state === 'wrong' ? c.coral : c.white}
              />
            </Row>
          ) : null}
          <PassageCard passage={passageOf(q, passages)} />
          <Card pad={16} lift={5} gap={10}>
            <QuestionText q={q} />
          </Card>
          {numeric ? <NumberField value={number} onChange={setNumber} off={!!checked} /> : null}
          {numeric && checked ? <Tag title={`Right answer: ${rightText(q, checked.correct, checked.also)}`} bg={c.green} style={{ alignSelf: 'flex-start' }} /> : null}
          <View style={{ gap: 10 }}>
            {q.options.map((o, i) => {
              const chosen = picked.includes(o.key);
              const right = !!checked && [checked.correct, ...checked.also].some((a) => a.includes(o.key));
              return (
                <Option
                  key={o.key}
                  letter={letterAt(i)}
                  square={many}
                  tone={checked ? (right ? 'right' : chosen ? 'wrong' : 'plain') : chosen ? 'picked' : 'plain'}
                  icon={checked ? (right ? 'check' : chosen ? 'close' : undefined) : chosen ? 'check' : undefined}
                  onPress={checked ? undefined : () => pick(o.key)}
                >
                  <OptionText o={o} />
                </Option>
              );
            })}
          </View>
          {checked?.explanation ? (
            <Card bg={c.blue} lift={4} gap={6}>
              <T size={15} w={800}>
                Why
              </T>
              <Words size={16} lh={23}>
                {checked.explanation}
              </Words>
            </Card>
          ) : null}
          <Note bad text={error} />
        </View>
      </Body>
      <Footer>
        {checked ? (
          <Button
            title={at === questions.length - 1 ? 'Finish' : 'Next question'}
            dark
            arrow={at < questions.length - 1}
            iconRight={at === questions.length - 1 ? 'check' : undefined}
            flex
            onPress={next}
          />
        ) : (
          <>
            <Button title="Skip" off={busy} onPress={() => check([], true)} />
            <Button title={busy ? 'Checking…' : 'Check'} dark iconRight="check" flex off={busy || (numeric ? !/\d/.test(number) : !picked.length)} onPress={() => check(picked)} />
          </>
        )}
      </Footer>
    </>
  );
}
