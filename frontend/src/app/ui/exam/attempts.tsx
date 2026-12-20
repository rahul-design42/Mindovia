import { useLocalSearchParams } from 'expo-router';

import { day, Empty, useLoad, Waiting } from '@/ui/data';
import { mark, took } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Footer, go, Header, Press, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

type Past = {
  attemptId: string;
  examId: string;
  title: string;
  number: number;
  at: string;
  hidden: boolean;
  score?: number;
  max?: number;
  right?: number;
  seconds?: number;
  pending?: number;
  best?: boolean;
};

/** Design 28: Attempt history. With an exam id: that exam's attempts. Without: all of this person's attempts. */
export default function AttemptsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<{ title: string; attempts: Past[] }>(id ? `/exams/${id}/attempts` : '/exams/attempts');
  const list = data?.attempts ?? [];
  const best = list.find((a) => a.best);
  return (
    <Screen size="page">
      <Header title="Attempts" subtitle={data?.title || undefined} />
      <Body gap={16}>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : list.length === 0 ? (
          <Empty icon="clock" title="No attempts yet" text="Finished exams show here with their results." />
        ) : (
          <>
            {id && best ? (
              <Row gap={12}>
                <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
                  <T size={14} lh={18} w={700}>
                    Best score
                  </T>
                  <T size={30} lh={36} w={800}>
                    {mark(best.score ?? 0)}
                  </T>
                  <T size={14} lh={18} w={600}>{`Attempt ${best.number}`}</T>
                </Card>
                <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
                  <T size={14} lh={18} w={700}>
                    Attempts
                  </T>
                  <T size={30} lh={36} w={800}>
                    {list.length}
                  </T>
                  <T size={14} lh={18} w={600}>{`Since ${day(list[list.length - 1].at)}`}</T>
                </Card>
              </Row>
            ) : null}
            <Grid min={400}>
              {list.map((a) => (
                <Press key={a.attemptId} onPress={() => go('result', { id: a.attemptId })}>
                  <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Tile size={46} bg={a.best ? c.yellow : c.white}>
                      <T size={18} lh={22} w={800}>
                        {a.number}
                      </T>
                    </Tile>
                    <Col flex>
                      <T size={17} w={700} lines={1}>
                        {a.hidden ? (id ? 'Results not released yet' : a.title) : id ? `${mark(a.score ?? 0)} of ${mark(a.max ?? 0)}` : a.title}
                      </T>
                      <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                        {(a.hidden
                          ? [day(a.at), id ? '' : 'results not released yet']
                          : [
                            id ? '' : `${mark(a.score ?? 0)} of ${mark(a.max ?? 0)}`,
                            day(a.at),
                            took(a.seconds ?? 0),
                            `${a.right} right`,
                            a.pending ? 'marking not finished' : '',
                          ]
                        )
                          .filter(Boolean)
                          .join(' · ')}
                      </T>
                    </Col>
                    {a.best ? <Tag title="Best" bg={c.green} /> : <Icon name="chevron" size={20} stroke={2.5} />}
                  </Card>
                </Press>
              ))}
            </Grid>
          </>
        )}
      </Body>
      {id && data ? (
        <Footer>
          <Button title={list.length ? 'Attempt again' : 'Take the exam'} dark arrow flex onPress={() => go('instructions', { id })} />
        </Footer>
      ) : null}
    </Screen>
  );
}
