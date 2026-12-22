import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { mark, plural, when } from '@/ui/exams';
import { Body, Button, Card, Col, Footer, go, Header, IconButton, Press, Row, Screen, SpaceBar, T, Tabs, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

/** What was allowed this student, and their attempts that no longer count. */
type About = { userId: string | null; extraMinutes: number; until: string | null; earlier: string[]; name: string; avatar?: string };
type Submitted = About & {
  attemptId: string;
  submittedAt: string;
  score: number;
  max: number;
  pending: number;
  leftScreen: number;
  endedForLeaving: boolean;
};
type Data = {
  _id: string;
  title: string;
  institution: string;
  students: number;
  resultsReleased: boolean;
  resultsLater: boolean;
  toEvaluate: Submitted[];
  done: Submitted[];
  running: (About & { endsAt: string })[];
  state: 'open' | 'upcoming' | 'closed';
  endAt: string | null;
  answersOpen: boolean;
  missing: About[];
};

/** Design 29: Exam submissions */
export default function SubmissionsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, viewing, reload } = useLoad<Data>(id ? `/exams/${id}/submissions` : null);
  const [tab, setTab] = useState(0);
  const { busy, error: problem, run } = useAction();
  const release = () =>
    run(async () => {
      await api.post(`/exams/${id}/release`);
      await reload();
    });
  const [closing, setClosing] = useState(false);
  const close = async () => {
    await run(async () => {
      await api.post(`/exams/${id}/close`);
      await reload();
    });
    setClosing(false);
  };
  const submitted = data ? data.toEvaluate.length + data.done.length : 0;
  const rows = data ? [data.toEvaluate, data.done][tab] : undefined;
  // Those still to take it, with whoever is taking it now first.
  const waiting = data ? [...data.running.map((r) => ({ ...r, now: true })), ...data.missing.map((m) => ({ ...m, now: false, endsAt: '' }))] : [];
  const more = (a: About) =>
    a.userId && !viewing ? <IconButton icon="more" label={`More for ${a.name}`} onPress={() => go('allowance', { id: id!, user: a.userId! })} /> : null;
  return (
    <Screen size="page">
      <Header
        title="Submissions"
        subtitle={data?.title}
        right={data ? <IconButton icon="chart" label="How it went" onPress={() => go('analysis', { id: id! })} /> : undefined}
      />
      {data ? <SpaceBar name={data.institution} /> : null}
      <Body>
        {!data ? (
          <Waiting error={id ? error : 'Open an exam from your institution.'} retry={reload} />
        ) : (
          <>
            <Row gap={12}>
              <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
                <T size={14} lh={18} w={700}>
                  Submitted
                </T>
                <T size={30} lh={36} w={800}>
                  {submitted}
                  <T size={17} lh={36} w={700}>{` / ${data.students}`}</T>
                </T>
                <T size={14} lh={18} w={600}>
                  {data.running.length ? `${data.running.length} taking it now` : `${data.missing.length} not yet`}
                </T>
              </Card>
              <Card bg={data.toEvaluate.length ? c.coral : c.green} pad={[12, 14]} radius={18} lift={4} flex>
                <T size={14} lh={18} w={700}>
                  To evaluate
                </T>
                <T size={30} lh={36} w={800}>
                  {data.toEvaluate.length}
                </T>
                <T size={14} lh={18} w={600}>{`${data.done.length} done`}</T>
              </Card>
            </Row>
            {data.resultsLater && !data.resultsReleased ? (
              <Card bg={c.yellow} lift={4} gap={10}>
                <T w={700}>Students cannot see their results yet</T>
                {viewing ? null : <Button title={busy ? 'Releasing…' : 'Release results'} icon="check" height={44} off={busy} onPress={release} />}
              </Card>
            ) : null}
            {data.state === 'open' && !data.answersOpen ? (
              <Card bg={c.white} lift={4} gap={10}>
                <T w={700}>
                  {data.endAt ? `Open until ${when(data.endAt)}. Students see the right answers after that.` : 'Students see the right answers once everyone has taken it, or you close it.'}
                </T>
                {viewing ? null : <Button title="Close the exam" icon="clock" height={44} off={busy} onPress={() => setClosing(true)} />}
              </Card>
            ) : null}
            <Note bad text={problem} />
            <Tabs items={[`To evaluate ${data.toEvaluate.length}`, `Done ${data.done.length}`, `Not yet ${waiting.length}`]} onChange={setTab} />
            {(rows ?? waiting).length === 0 ? (
              <T size={15} lh={21} w={600} color={c.soft}>
                {tab === 2 ? 'Everyone has taken it.' : 'No one here.'}
              </T>
            ) : null}
            <Grid rows min={440}>
              {rows
                ? rows.map((s, i) => (
                  <Row key={s.attemptId} gap={10}>
                    <Press row gap={12} style={{ flex: 1 }} onPress={() => go(tab === 0 && !viewing ? 'evaluate' : 'result', { id: s.attemptId })}>
                      <Avatar uri={s.avatar} name={s.name} size={44} bg={TINTS[i % TINTS.length]} />
                      <Col flex>
                        <T size={17} w={700} lines={1}>
                          {s.name}
                        </T>
                        <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                          {[tab === 1 ? `${mark(s.score)} of ${mark(s.max)}` : '', `Submitted ${when(s.submittedAt)}`].filter(Boolean).join(' · ')}
                        </T>
                      </Col>
                      {s.leftScreen ? <Tag title={s.endedForLeaving ? `Ended · left ${s.leftScreen}×` : `Left ${s.leftScreen}×`} bg={s.endedForLeaving ? c.coral : c.yellow} /> : null}
                    </Press>
                    {more(s)}
                  </Row>
                ))
                : waiting.map((m, i) => (
                  <Row key={m.userId ?? i} gap={12}>
                    <Avatar uri={m.avatar} name={m.name} size={44} bg={TINTS[i % TINTS.length]} />
                    <Col flex>
                      <T size={17} w={700} lines={1}>
                        {m.name}
                      </T>
                      {m.now || m.until || m.extraMinutes ? (
                        <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                          {[m.now ? `Taking it now, until ${when(m.endsAt)}` : m.until ? `May start until ${when(m.until)}` : '', m.extraMinutes ? `${m.extraMinutes} min extra` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </T>
                      ) : null}
                    </Col>
                    {more(m)}
                  </Row>
                ))}
            </Grid>
          </>
        )}
      </Body>
      {data?.toEvaluate.length && !viewing ? (
        <Footer>
          <Button
            title={`Evaluate ${plural(data.toEvaluate.length, 'submission')}`}
            dark
            arrow
            flex
            onPress={() => go('evaluate', { id: data.toEvaluate[0].attemptId })}
          />
        </Footer>
      ) : null}
      <Confirm
        open={closing}
        title="Close this exam?"
        text={data?.missing.length ? `${plural(data.missing.length, 'student')} can no longer take it.` : 'Nobody can start it any more.'}
        yes={busy ? 'Closing…' : 'Close'}
        bad
        busy={busy}
        onYes={close}
        onNo={() => setClosing(false)}
      />
    </Screen>
  );
}
