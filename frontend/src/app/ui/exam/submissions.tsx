import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { mark, plural, when } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Footer, go, Header, Press, Row, Screen, SpaceBar, T, Tabs, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

type Submitted = {
  attemptId: string;
  name: string;
  avatar?: string;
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
  running: number;
  missing: { name: string; avatar?: string }[];
};

/** Design 29: Exam submissions */
export default function SubmissionsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<Data>(id ? `/exams/${id}/submissions` : null);
  const [tab, setTab] = useState(0);
  const { busy, error: problem, run } = useAction();
  const release = () =>
    run(async () => {
      await api.post(`/exams/${id}/release`);
      await reload();
    });
  const submitted = data ? data.toEvaluate.length + data.done.length : 0;
  const rows = data ? [data.toEvaluate, data.done][tab] : undefined;
  return (
    <Screen>
      <Header title="Submissions" subtitle={data?.title} />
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
                  {data.running ? `${data.running} taking it now` : `${data.missing.length} not yet`}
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
                <Button title={busy ? 'Releasing…' : 'Release results'} icon="check" height={44} off={busy} onPress={release} />
              </Card>
            ) : null}
            <Note bad text={problem} />
            <Tabs items={[`To evaluate ${data.toEvaluate.length}`, `Done ${data.done.length}`, `Missing ${data.missing.length}`]} onChange={setTab} />
            {(rows ?? data.missing).length === 0 ? (
              <T size={15} lh={21} w={600} color={c.soft}>
                {tab === 2 ? 'Everyone has taken it.' : 'No one here.'}
              </T>
            ) : null}
            {rows
              ? rows.map((s, i) => (
                  <Press key={s.attemptId} row gap={12} onPress={() => go(tab === 0 ? 'evaluate' : 'result', { id: s.attemptId })}>
                    <Avatar uri={s.avatar} name={s.name} size={44} bg={TINTS[i % TINTS.length]} />
                    <Col flex>
                      <T size={17} w={700} lines={1}>
                        {s.name}
                      </T>
                      <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                        {[tab === 1 ? `${mark(s.score)} of ${mark(s.max)}` : '', `Submitted ${when(s.submittedAt)}`].filter(Boolean).join(' · ')}
                      </T>
                    </Col>
                    {s.leftScreen ? <Tag title={s.endedForLeaving ? `Ended · left ${s.leftScreen}×` : `Left ${s.leftScreen}×`} bg={s.endedForLeaving ? c.coral : c.yellow} /> : <Icon name="chevron" size={20} stroke={2.5} />}
                  </Press>
                ))
              : data.missing.map((m, i) => (
                  <Row key={`${m.name}${i}`} gap={12}>
                    <Avatar uri={m.avatar} name={m.name} size={44} bg={TINTS[i % TINTS.length]} />
                    <T size={17} w={700} lines={1} style={{ flex: 1 }}>
                      {m.name}
                    </T>
                  </Row>
                ))}
          </>
        )}
      </Body>
      {data?.toEvaluate.length ? (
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
    </Screen>
  );
}
