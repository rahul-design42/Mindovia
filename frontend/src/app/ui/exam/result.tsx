import { useLocalSearchParams } from 'expo-router';

import { Empty, Note, useLoad, Waiting } from '@/ui/data';
import { mark, plural, took, when } from '@/ui/exams';
import { Body, Button, Card, Col, Footer, go, Header, Progress, Row, Screen, T, Tag } from '@/ui/kit';
import { c } from '@/ui/theme';

type Result = {
  attemptId: string;
  examId: string;
  title: string;
  personal: boolean;
  hidden: boolean;
  score: number;
  max: number;
  right: number;
  wrong: number;
  skipped: number;
  /** Several right answers, of which only some were chosen. */
  partial: number;
  /** Among everyone who took it. Null until it is over and marked. */
  standing: { rank: number; of: number; percentile: number; average: number; highest: number } | null;
  pending: number;
  /** In a past paper: questions without an official answer. */
  unkeyed?: number;
  seconds: number;
  bySection: { title: string; right: number; total: number; score: number; max: number }[];
  number: number;
  attempts: number;
  previous: number | null;
  best: boolean;
  canMark: boolean;
  canRetry: boolean;
  endedForLeaving: boolean;
  /** The right answers are held back while anyone can still take the exam; `answersAt` is when it closes, if that is set. */
  answersOpen: boolean;
  answersAt: string | null;
};

/** Design 26: Result */
export default function ResultScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<Result>(id ? `/exams/attempts/${id}/result` : null);
  const change = data && data.previous !== null ? data.score - data.previous : 0;
  // The section with the lowest share of its marks, when there is more than one to compare.
  const weakest =
    data && !data.hidden && data.bySection.length > 1
      ? [...data.bySection].sort((a, b) => a.score / (a.max || 1) - b.score / (b.max || 1))[0]
      : undefined;
  return (
    <Screen>
      <Header title="Result" subtitle={data?.title} />
      <Body gap={16}>
        {!data ? (
          <Waiting error={id ? error : 'Open an exam from My exams.'} retry={reload} />
        ) : data.hidden ? (
          <Empty icon="clock" title="Submitted" text="Your teacher has not released the results yet." />
        ) : (
          <>
            <Card bg={c.yellow} pad={18} lift={5} gap={6}>
              <Tag title={`ATTEMPT ${data.number}${data.best ? ' · YOUR BEST' : ''}`} rotate={-2} spaced style={{ alignSelf: 'flex-start' }} />
              {data.max ? (
                <T size={48} lh={56} w={800} heading>
                  {mark(data.score)}
                  <T size={20} lh={56} w={800}>{`  of ${mark(data.max)}`}</T>
                </T>
              ) : (
                <T size={24} lh={32} w={800} heading>
                  No official answers, so no score
                </T>
              )}
              <T size={15} lh={20} w={600}>
                {[
                  data.previous === null || !data.max
                    ? ''
                    : change === 0
                      ? `Same as attempt ${data.number - 1}`
                      : `${change > 0 ? 'Up' : 'Down'} ${mark(Math.abs(change))} from attempt ${data.number - 1}`,
                  `finished in ${took(data.seconds)}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </T>
            </Card>
            {data.max ? (
            <Row gap={12}>
              {(
                [
                  ['Right', data.right, c.green],
                  ...(data.partial ? [['Partly', data.partial, c.yellow] as const] : []),
                  ['Wrong', data.wrong, c.coral],
                  ['Skipped', data.skipped, c.white],
                ] as const
              ).map(([title, n, bg]) => (
                <Card key={title} bg={bg} pad={[12, 14]} radius={18} lift={4} flex>
                  <T size={14} lh={18} w={700} lines={1}>
                    {title}
                  </T>
                  <T size={30} lh={36} w={800}>
                    {n}
                  </T>
                </Card>
              ))}
            </Row>
            ) : null}
            {data.unkeyed && data.max ? <Note icon="info" text={`${plural(data.unkeyed, 'question')} without an official answer left out.`} /> : null}
            {data.standing ? (
              <Card lift={5} gap={10}>
                <Row gap={12}>
                  <Col flex>
                    <T size={14} lh={18} w={700} color={c.soft}>
                      Rank
                    </T>
                    <T size={30} lh={36} w={800}>
                      {data.standing.rank}
                      <T size={17} lh={36} w={700}>{` of ${data.standing.of}`}</T>
                    </T>
                  </Col>
                  <Col flex>
                    <T size={14} lh={18} w={700} color={c.soft}>
                      Percentile
                    </T>
                    <T size={30} lh={36} w={800}>
                      {mark(data.standing.percentile)}
                    </T>
                  </Col>
                </Row>
                <T size={15} lh={20} w={600}>{`Average ${mark(data.standing.average)} · highest ${mark(data.standing.highest)}`}</T>
              </Card>
            ) : null}
            {data.endedForLeaving ? (
              <Card bg={c.coral} lift={4}>
                <T w={700}>This exam ended early because the exam screen was left too many times.</T>
              </Card>
            ) : null}
            {data.pending ? (
              <Card bg={c.blue} lift={4} gap={10}>
                <T w={700}>{`${plural(data.pending, 'written answer')} not marked yet`}</T>
                <T size={14} lh={19} w={600}>
                  {data.personal
                    ? 'The score above leaves them out until you mark them.'
                    : 'The score above leaves them out until your teacher marks them.'}
                </T>
                {data.canMark ? (
                  <Button title="Mark them now" icon="pencil" height={44} onPress={() => go('evaluate', { id: data.attemptId })} />
                ) : null}
              </Card>
            ) : null}
            {data.answersOpen ? null : (
              <Note icon="clock" text={data.answersAt ? `The right answers open ${when(data.answersAt)}.` : 'The right answers open when everyone has finished.'} />
            )}
            {data.max ? (
            <Card lift={5} gap={12}>
              <T size={19} lh={24} w={800} heading>
                By section
              </T>
              {data.bySection.map((s) => (
                <Col key={s.title} gap={6}>
                  <Row gap={10} style={{ justifyContent: 'space-between' }}>
                    <T size={15} lh={20} w={700} lines={1} style={{ flex: 1 }}>
                      {s === weakest ? `${s.title} · weakest` : s.title}
                    </T>
                    <T size={15} lh={20} w={800}>{`${mark(s.score)} of ${mark(s.max)}`}</T>
                  </Row>
                  <Progress
                    value={Math.max(0, Math.min(100, (s.score / (s.max || 1)) * 100))}
                    color={s === weakest ? c.coral : c.green}
                    label={`${s.title}: ${mark(s.score)} of ${mark(s.max)} marks`}
                    height={12}
                  />
                </Col>
              ))}
            </Card>
            ) : null}
          </>
        )}
      </Body>
      {data && !data.hidden && (data.canRetry || data.answersOpen) ? (
        <Footer>
          {data.canRetry ? <Button title="Try again" onPress={() => go('instructions', { id: data.examId })} /> : null}
          {data.answersOpen ? <Button title="See solutions" dark arrow flex onPress={() => go('solutions', { id: data.attemptId })} /> : null}
        </Footer>
      ) : null}
    </Screen>
  );
}
