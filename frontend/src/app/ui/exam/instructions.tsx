import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { mark, minutes, plural, swap, when } from '@/ui/exams';
import { Icon, type IconName } from '@/ui/icons';
import { CheckLine } from '@/ui/inputs';
import { Body, Button, Card, Footer, go, Header, IconButton, MenuRow, Row, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

type Summary = {
  _id: string;
  title: string;
  description?: string;
  instructions?: string[];
  language?: string;
  questions: number;
  marks: number;
  durationMinutes: number;
  personal: boolean;
  /** The person may send it to someone in a chat. */
  canShare?: boolean;
  owner: boolean;
  staff: boolean;
  startAt: string | null;
  endAt: string | null;
  state: 'open' | 'upcoming' | 'closed';
  marksEach: number | null;
  negativeEach: number | null;
  written: number;
  resultsLater: boolean;
  resultsAt: string | null;
  fixedClock: boolean;
  leaveLimit: number;
  attemptId: string | null;
  done: number;
  blocked: string;
  /** A past paper. `rubric` is what it prints above its sections. */
  library?: boolean;
  added?: boolean;
  unkeyed?: number;
  provisional?: boolean;
  rubric?: { title: string; text: string }[];
};

const nth = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

/** Design 24: Instructions */
export default function InstructionsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, viewing, reload } = useLoad<Summary>(id ? `/exams/${id}` : null);
  const [ready, setReady] = useState(false);
  const { busy, error: problem, run } = useAction();

  const start = () =>
    run(async () => {
      if (data!.library && !data!.added) await api.post(`/library/${id}`);
      const attemptId = data!.attemptId ?? (await api.post(`/exams/${id}/attempts`)).data.data.attemptId;
      swap('attempt', { id: attemptId });
    });
  const copy = () =>
    run(async () => {
      const made = (await api.post(`/exams/${id}/copy`)).data.data;
      swap('editExam', { id: made._id });
    });
  const unpublish = () =>
    run(async () => {
      await api.post(`/exams/${id}/unpublish`);
      swap('editExam', { id: id! });
    });

  const facts: [IconName, string, string][] = !data
    ? []
    : [
        ...(data.unkeyed
          ? [['info', c.coral, data.unkeyed === data.questions - data.written ? 'No official answers were published, so there is no score' : `${plural(data.unkeyed, 'question')} without an official answer`] as [IconName, string, string]]
          : []),
        ...(data.provisional ? [['info', c.yellow, 'Marked with the provisional answer key'] as [IconName, string, string]] : []),
        data.marksEach !== null
          ? [
              'check',
              c.green,
              `+${mark(data.marksEach)} for a right answer${data.negativeEach ? `, −${mark(data.negativeEach)} for a wrong one` : ''}`,
            ]
          : ['check', c.green, 'Each question shows its own marks'],
        ['check', c.green, 'Skipped questions cost nothing'],
        ['check', c.green, 'Answers are saved as you go'],
        ...(data.written
          ? [
              [
                'pencil',
                c.yellow,
                `${plural(data.written, 'written answer')} ${data.personal ? 'you mark yourself afterwards' : 'marked by your teacher'}`,
              ] as [IconName, string, string],
            ]
          : []),
        ...(data.personal
          ? []
          : [
              [
                'eye',
                data.leaveLimit ? c.coral : c.yellow,
                data.leaveLimit
                  ? `Stay on the exam screen: the exam ends the ${nth(data.leaveLimit)} time you leave it`
                  : 'Leaving the exam screen is noted for your teacher',
              ] as [IconName, string, string],
            ]),
        ...(data.fixedClock ? [['clock', c.coral, `The clock ${data.state === 'upcoming' ? 'starts' : 'started'} at ${when(data.startAt)} for everyone`] as [IconName, string, string]] : []),
        ['clock', c.yellow, 'The exam submits by itself when time runs out'],
        ...(data.resultsLater
          ? [['info', c.yellow, data.resultsAt ? `Results come out ${when(data.resultsAt)}` : 'Your teacher releases the results later'] as [IconName, string, string]]
          : []),
      ];

  return (
    <Screen>
      <Header
        title={viewing ? 'Exam' : data?.attemptId ? 'Continue' : 'Before you start'}
        right={data?.canShare ? <IconButton icon="share" label="Share" onPress={() => go('shareTo', { kind: 'exam', id: data._id, title: data.title })} /> : undefined}
      />
      <Body gap={16}>
        {!data ? (
          <Waiting error={id ? error : 'Open an exam from My exams.'} retry={reload} />
        ) : (
          <>
            <T size={28} lh={34} w={800}>
              {data.title}
            </T>
            {data.description ? (
              <T size={16} lh={22} w={600} color={c.soft}>
                {data.description}
              </T>
            ) : null}
            <Row gap={12}>
              {(
                [
                  ['Questions', String(data.questions), c.blue],
                  ['Time', minutes(data.durationMinutes), c.green],
                  ['Marks', mark(data.marks), c.purple],
                ] as const
              ).map(([title, value, bg]) => (
                <Card key={title} bg={bg} pad={[12, 14]} radius={18} lift={4} flex>
                  <T size={14} lh={18} w={700}>
                    {title}
                  </T>
                  <T size={24} lh={32} w={800} lines={1}>
                    {value}
                  </T>
                </Card>
              ))}
            </Row>
            {data.startAt ? (
              <Note
                icon="calendar"
                text={
                  data.state === 'upcoming'
                    ? `Opens ${when(data.startAt)}`
                    : data.state === 'closed'
                      ? `Closed ${when(data.endAt)}`
                      : `Open until ${when(data.endAt)}`
                }
              />
            ) : null}
            <Card lift={5} gap={12}>
              <T size={19} lh={24} w={800} heading>
                Good to know
              </T>
              {facts.map(([icon, bg, text]) => (
                <Row key={text} gap={12} style={{ alignItems: 'flex-start' }}>
                  <Tile size={28} radius={14} bg={bg}>
                    <Icon name={icon} size={15} stroke={3} />
                  </Tile>
                  <T size={16} lh={22} w={600} style={{ flex: 1 }}>
                    {text}
                  </T>
                </Row>
              ))}
            </Card>
            {data.instructions?.length ? (
              <Card lift={5} gap={12}>
                <T size={19} lh={24} w={800} heading>
                  {data.personal ? 'Exam rules' : 'Rules from your teacher'}
                </T>
                {data.instructions.map((rule, i) => (
                  <Row key={`${i}-${rule}`} gap={12} style={{ alignItems: 'flex-start' }}>
                    <Tile size={28} radius={14} bg={c.purple}>
                      <T size={14} lh={18} w={800}>
                        {i + 1}
                      </T>
                    </Tile>
                    <T size={16} lh={22} w={600} style={{ flex: 1 }}>
                      {rule}
                    </T>
                  </Row>
                ))}
              </Card>
            ) : null}
            {data.rubric?.length ? (
              <Card lift={4} gap={12}>
                {data.rubric.map((r) => (
                  <T key={r.title} size={15} lh={22} w={600}>
                    {r.text}
                  </T>
                ))}
              </Card>
            ) : null}
            {viewing ? null : data.blocked ? (
              <Note text={data.blocked} />
            ) : data.attemptId ? null : (
              <CheckLine title="I have read this and I am ready" on={ready} onChange={setReady} />
            )}
            {(data.done && !data.personal) || data.staff || data.library ? (

              <Card lift={4} gap={12}>
                {data.done && !data.personal ? (
                  <MenuRow
                    icon="clock"
                    bg={c.blue}
                    title="Your attempts"
                    note={plural(data.done, 'attempt')}
                    onPress={() => go('attempts', { id: data._id })}
                  />
                ) : null}
                {data.staff && !data.personal ? (
                  <MenuRow
                    icon="people"
                    bg={c.green}
                    title="Submissions"
                    note={viewing ? 'Who has taken it' : 'Who has taken it, and marking'}
                    onPress={() => go('submissions', { id: data._id })}
                  />
                ) : null}
                {data.staff ? (
                  <MenuRow icon="file" bg={c.coral} title="Questions and right answers" onPress={() => go('editExam', { id: data._id })} />
                ) : null}
                {data.library ? (
                  <>
                    {data.done ? <MenuRow icon="chart" bg={c.blue} title="Results" note={plural(data.done, 'attempt')} onPress={() => go('attempts', { id: data._id })} /> : null}
                    <MenuRow icon="copy" bg={c.purple} title="Make a copy to edit" onPress={busy ? undefined : copy} />
                  </>
                ) : null}
                {data.owner ? (
                  <>
                    <MenuRow icon="copy" bg={c.purple} title="Make a copy to edit" onPress={busy ? undefined : copy} />
                    {data.done === 0 && !data.attemptId ? (
                      <MenuRow icon="pencil" bg={c.yellow} title="Unpublish and edit" onPress={busy ? undefined : unpublish} />
                    ) : null}
                  </>
                ) : null}
              </Card>
            ) : null}
            <Note bad text={problem} />
          </>
        )}
      </Body>
      {data && !viewing && (data.attemptId || !data.blocked) ? (
        <Footer>
          <Button
            title={busy ? 'Please wait…' : data.attemptId ? 'Continue exam' : 'Start exam'}
            dark
            arrow
            flex
            off={busy || (!data.attemptId && !ready)}
            onPress={start}
          />
        </Footer>
      ) : null}
    </Screen>
  );
}
