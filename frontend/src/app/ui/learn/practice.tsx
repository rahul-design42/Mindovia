import { useState } from 'react';

import { Empty, useLoad, Waiting } from '@/ui/data';
import { Body, Button, Card, Chips, Col, Footer, go, Header, Row, Screen, T, Tabs, Toggle } from '@/ui/kit';
import { c } from '@/ui/theme';

type Group = { subject: string; topic: string; total: number; missed: number };
const SIZES = [10, 20, 30, 50];

/** Design 15: Practice setup */
export default function PracticeScreen() {
  const { data, error, reload } = useLoad<{ groups: Group[] }>('/practice');
  const [subject, setSubject] = useState('');
  const [topics, setTopics] = useState<string[]>([]);
  const [size, setSize] = useState(0);
  const [missed, setMissed] = useState(false);
  const [timed, setTimed] = useState(false);

  const groups = data?.groups ?? [];
  const subjects = [...new Set(groups.map((g) => g.subject).filter(Boolean))];
  const topicsHere = groups.filter((g) => g.subject === subject && g.topic).map((g) => g.topic);
  const fits = groups.filter((g) => (!subject || g.subject === subject) && (!topics.length || topics.includes(g.topic)));
  const count = (list: Group[], wrong: boolean) => list.reduce((n, g) => n + (wrong ? g.missed : g.total), 0);
  const n = Math.min(SIZES[size], count(fits, missed));

  const pickTopics = (asked: number[]) => {
    // "All topics" clears the others, and choosing a topic lets go of "All topics".
    const wantsAll = asked.includes(0) && topics.length > 0;
    setTopics(wantsAll ? [] : asked.filter((i) => i > 0).map((i) => topicsHere[i - 1]));
  };
  const start = () =>
    go('session', {
      from: 'practice',
      subject,
      topics: topics.join('\n'),
      count: String(SIZES[size]),
      missed: missed ? '1' : '',
      timed: timed ? '1' : '',
    });

  return (
    <Screen>
      <Header title="Practice" />
      <Body gap={18}>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : !groups.length ? (
          <Empty
            icon="target"
            title="Nothing to practise yet"
            text="Questions from the exams you publish come here."
            action="My exams"
            onPress={() => go('myExams')}
          />
        ) : (
          <>
            {subjects.length ? (
              <Col gap={10}>
                <T size={19} lh={24} w={800} heading>
                  Subject
                </T>
                <Chips
                  items={['All', ...subjects]}
                  value={[subject ? subjects.indexOf(subject) + 1 : 0]}
                  onPick={([i]) => {
                    setSubject(i ? subjects[i - 1] : '');
                    setTopics([]);
                  }}
                />
              </Col>
            ) : null}
            {topicsHere.length ? (
              <Col gap={10}>
                <T size={19} lh={24} w={800} heading>
                  Topics
                </T>
                <Chips
                  items={['All topics', ...topicsHere]}
                  value={topics.length ? topics.map((t) => topicsHere.indexOf(t) + 1) : [0]}
                  multi
                  on={c.blue}
                  onPick={pickTopics}
                />
              </Col>
            ) : null}
            <Col gap={10}>
              <T size={19} lh={24} w={800} heading>
                How many questions?
              </T>
              <Tabs items={SIZES.map(String)} initial={size} onChange={setSize} />
            </Col>
            <Card pad={[16, 16]} lift={4} gap={16}>
              <Row gap={12}>
                <Col flex>
                  <T size={17} w={700}>
                    Only ones I got wrong
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft}>
                    {count(fits, true)} available
                  </T>
                </Col>
                <Toggle label="Only ones I got wrong" onChange={setMissed} />
              </Row>
              <Row gap={12}>
                <Col flex>
                  <T size={17} w={700}>
                    Timed
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft}>
                    1 minute per question
                  </T>
                </Col>
                <Toggle label="Timed" onChange={setTimed} />
              </Row>
            </Card>
          </>
        )}
      </Body>
      {groups.length ? (
        <Footer>
          <Button title={n ? `Start ${n} question${n === 1 ? '' : 's'}` : 'No questions here'} dark arrow={n > 0} flex off={!n} onPress={start} />
        </Footer>
      ) : null}
    </Screen>
  );
}
