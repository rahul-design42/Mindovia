import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { mark, when } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { CheckLine } from '@/ui/inputs';
import { back, Body, Button, Card, Chips, Footer, go, Header, Link, MenuRow, Row, Screen, T } from '@/ui/kit';
import { WhenPicker } from '@/ui/when';

type About = { userId: string | null; name: string; extraMinutes: number; until: string | null; earlier: string[] };
type Data = {
  title: string;
  state: 'open' | 'upcoming' | 'closed';
  answersOpen: boolean;
  toEvaluate: (About & { score: number; max: number })[];
  done: (About & { score: number; max: number })[];
  running: (About & { endsAt: string })[];
  missing: About[];
};
const EXTRA = [0, 10, 15, 20, 30, 45, 60];

/** More time, a late start or another attempt, for one student. Params: id (exam), user. */
export default function AllowanceScreen() {
  const { id, user } = useLocalSearchParams<{ id?: string; user?: string }>();
  const { data, error, reload } = useLoad<Data>(id ? `/exams/${id}/submissions` : null);
  const mine = (list?: About[]) => list?.find((x) => x.userId === user);
  const finished = mine(data?.done) ?? mine(data?.toEvaluate);
  const running = mine(data?.running);
  const who = finished ?? running ?? mine(data?.missing);
  return (
    <Screen>
      <Header title={who?.name ?? 'Student'} subtitle={data?.title} />
      {data && who ? (
        <Form key={user} exam={id!} data={data} who={who} finished={!!finished} running={!!running} />
      ) : (
        <Body>
          <Waiting error={data ? 'This student is no longer in the institution.' : id ? error : 'Open an exam first.'} retry={reload} />
        </Body>
      )}
    </Screen>
  );
}

function Form({ exam, data, who, finished, running }: { exam: string; data: Data; who: About; finished: boolean; running: boolean }) {
  const [extra, setExtra] = useState(who.extraMinutes);
  const [again, setAgain] = useState(false);
  const [until, setUntil] = useState<Date | null>(who.until ? new Date(who.until) : null);
  const { busy, error, run } = useAction();
  const choices = [...new Set([...EXTRA, who.extraMinutes])].sort((a, b) => a - b);
  const closed = data.state === 'closed';
  // A late start only matters once it has closed, for someone who may still take it.
  const late = closed && !running && (!finished || again);
  const untilChanged = late && (until?.toISOString() ?? null) !== who.until;
  const changed = extra !== who.extraMinutes || again || untilChanged;
  const save = () =>
    run(async () => {
      await api.put(`/exams/${exam}/students/${who.userId}/allowance`, {
        ...(extra !== who.extraMinutes ? { extraMinutes: extra } : {}),
        ...(again ? { again: true } : {}),
        ...(untilChanged ? { until: until?.toISOString() ?? null } : {}),
      });
      back();
    });
  const score = finished ? (who as Data['done'][number]) : null;
  return (
    <>
      <Body gap={16}>
        {score ? (
          <Card lift={4} gap={6}>
            <T size={15} w={700}>{`Finished · ${mark(score.score)} of ${mark(score.max)}`}</T>
            <CheckLine title="Let them take it again" on={again} onChange={setAgain} />
            {again ? (
              <T size={14} lh={19} w={600}>
                The new attempt counts instead of this one.
              </T>
            ) : null}
          </Card>
        ) : null}
        {late ? (
          <Card lift={4} gap={10}>
            <Row gap={10}>
              <Icon name="calendar" size={20} stroke={2.5} />
              <T w={700} style={{ flex: 1 }}>
                {until ? `May start until ${when(until.toISOString())}` : 'May start until'}
              </T>
              {until ? <Link title="Clear" onPress={() => setUntil(null)} /> : null}
            </Row>
            <WhenPicker value={until} onChange={setUntil} label="May start until" />
            {until && data.answersOpen ? <Note icon="alert" text="The others have already seen the right answers." /> : null}
          </Card>
        ) : null}
        {!finished || again ? (
          <Card lift={4} gap={10}>
            <T w={700}>{running ? 'Extra time · they are taking it now' : 'Extra time'}</T>
            <Chips items={choices.map((m) => (m ? `${m} min` : 'None'))} initial={[choices.indexOf(extra)]} onPick={(p) => setExtra(choices[p[0] ?? 0])} />
          </Card>
        ) : null}
        {who.earlier.map((a, i) => (
          <MenuRow key={a} icon="file" title={who.earlier.length > 1 ? `Earlier attempt ${who.earlier.length - i}` : 'Earlier attempt'} onPress={() => go('result', { id: a })} />
        ))}
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button title={busy ? 'Saving…' : 'Save'} dark iconRight="check" flex off={busy || !changed || (late && again && !until)} onPress={save} />
      </Footer>
    </>
  );
}
