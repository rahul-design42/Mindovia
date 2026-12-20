import { Empty, useLoad, Waiting } from '@/ui/data';
import { plural } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, go, Header, Progress, Row, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

type Topic = { name: string; subject: string; topic: string; right: number; total: number; percent: number };
type Mine = { accuracy: number | null; attempts: number; exams: number; tried: number; weak: Topic[]; strong: Topic[] };

/** Design 17: Progress and weak topics */
export default function ProgressScreen() {
  const { data, error, reload } = useLoad<Mine>('/practice/progress');
  return (
    <Screen size="page">
      <Header title="Progress" />
      <Body gap={16}>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : (
          <>
            <Row gap={12} style={{ alignItems: 'stretch' }}>
              <Card bg={c.green} flex pad={[14, 16]} lift={4} gap={2}>
                <T size={15} lh={20} w={700}>
                  Accuracy
                </T>
                <T size={32} lh={38} w={800}>
                  {data.accuracy === null ? '–' : `${data.accuracy}%`}
                </T>
                <T size={14} lh={18} w={600}>
                  Last 30 days
                </T>
              </Card>
              <Card bg={c.blue} flex pad={[14, 16]} lift={4} gap={2}>
                <T size={15} lh={20} w={700}>
                  Attempts
                </T>
                <T size={32} lh={38} w={800}>
                  {data.attempts}
                </T>
                <T size={14} lh={18} w={600}>
                  Across {plural(data.exams, 'exam')}
                </T>
              </Card>
            </Row>
            {!data.weak.length && !data.strong.length ? (
              data.tried ? (
                <Empty icon="chart" title="No topics yet" text="Topics show once your questions have a subject." />
              ) : (
                <Empty icon="chart" title="Nothing to show yet" text="Take an exam or practise, and your topics show here." />
              )
            ) : null}
            {data.weak.length ? (
              <T size={19} lh={24} w={800} heading>
                Work on these
              </T>
            ) : null}
            <Grid min={400} gap={16}>
              {data.weak.map((t) => (
                <Card key={`${t.subject}\n${t.topic}`} pad={16} lift={4} gap={10}>
                  <Row gap={10}>
                    <T size={18} lh={23} w={800} style={{ flex: 1 }}>
                      {t.name}
                    </T>
                    <T size={18} lh={23} w={800}>
                      {t.percent}%
                    </T>
                  </Row>
                  <Progress value={t.percent} color={c.coral} label={`${t.percent}% right`} height={12} />
                  <Row gap={10}>
                    <T size={14} lh={18} w={600} color={c.soft} style={{ flex: 1 }}>
                      {[`${t.right} of ${t.total} right`, t.topic ? t.subject : ''].filter(Boolean).join(' · ')}
                    </T>
                    <Button
                      title="Practise 10"
                      height={42}
                      onPress={() => go('session', { from: 'practice', subject: t.subject, topics: t.topic, count: '10' })}
                    />
                  </Row>
                </Card>
              ))}
            </Grid>
            {data.strong.length ? (
              <T size={19} lh={24} w={800} heading>
                Going well
              </T>
            ) : null}
            <Grid min={320} gap={16}>
              {data.strong.map((t) => (
                <Row key={`${t.subject}\n${t.topic}`} gap={12}>
                  <Tile size={46} bg={c.yellow}>
                    <Icon name="star" />
                  </Tile>
                  <Col flex>
                    <T size={17} w={700}>
                      {t.name}
                    </T>
                    <T size={14} lh={18} w={600} color={c.soft}>
                      {t.percent}% right · {plural(t.total, 'question')}
                    </T>
                  </Col>
                </Row>
              ))}
            </Grid>
          </>
        )}
      </Body>
    </Screen>
  );
}
