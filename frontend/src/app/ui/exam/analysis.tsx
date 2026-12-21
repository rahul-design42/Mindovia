import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import api from '@/services/api';
import { Empty, Note, TINTS, useAction, useFresh, useLoad, Waiting } from '@/ui/data';
import { answerText, letterAt, mark, type Passage, type PaperQuestion, plural } from '@/ui/exams';
import { download } from '@/ui/files';
import { Icon } from '@/ui/icons';
import { Body, Card, Col, go, Header, IconButton, Press, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { Words } from '@/ui/maths';
import { Avatar } from '@/ui/pictures';
import { OptionText, PassageCard, passageOf, QuestionText } from '@/ui/question';
import { c } from '@/ui/theme';
import { Split } from '@/ui/wide';

type Count = Record<'right' | 'wrong' | 'partial' | 'skipped' | 'pending' | 'marked', number>;
type Question = PaperQuestion & { section: string; correct: string[]; cancelled: boolean; count: Count; chosen: Record<string, number>; average: number };
type Ranked = { rank: number; percentile: number; attemptId: string; name: string; avatar?: string; score: number; max: number; pending: number };
type Data = {
  title: string;
  max: number;
  over: boolean;
  pending: number;
  summary: { of: number; average: number; highest: number; lowest: number; median: number } | null;
  spread: number[];
  ranking: Ranked[];
  passages: Passage[];
  questions: Question[];
};

/** How an exam went: the marks, the ranking and each question. For those who run it. */
export default function AnalysisScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, viewing, reload } = useLoad<Data>(id ? `/exams/${id}/analysis` : null);
  useFresh(reload);
  const [tab, setTab] = useState(0);
  const { busy, error: problem, run } = useAction();
  const save = () =>
    run(async () => {
      const { data: link } = (await api.post(`/exams/${id}/download`)).data;
      await download(link.path);
    });
  const s = data?.summary;
  return (
    <Screen size="page">
      <Header
        title="How it went"
        subtitle={data?.title}
        right={s && !viewing ? <IconButton icon="download" label="Download the results" onPress={busy ? undefined : save} /> : undefined}
      />
      <Body>
        {!data ? (
          <Waiting error={id ? error : 'Open an exam from your institution.'} retry={reload} />
        ) : !s ? (
          <Empty icon="chart" title="No results yet" text="They appear when the first student has finished." />
        ) : (
          <>
            <Note bad text={problem} />
            {data.pending ? <Note icon="pencil" text={`${plural(data.pending, 'student')} with written answers still to mark. Their marks will go up.`} /> : null}
            <Split
              first
              width={360}
              side={
                <>
                  <Row gap={10}>
                    {(
                      [
                        ['Average', s.average, c.yellow],
                        ['Highest', s.highest, c.green],
                        ['Lowest', s.lowest, c.coral],
                      ] as const
                    ).map(([title, n, bg]) => (
                      <Card key={title} bg={bg} pad={[10, 12]} radius={18} lift={4} flex>
                        <T size={14} lh={18} w={700}>
                          {title}
                        </T>
                        <T size={26} lh={32} w={800}>
                          {mark(n)}
                        </T>
                      </Card>
                    ))}
                  </Row>
                  <Spread spread={data.spread} max={data.max} />
                </>
              }
              main={
                <>
                  <Tabs items={[`Ranking ${s.of}`, `Questions ${data.questions.length}`]} onChange={setTab} />
                  {tab === 0
                    ? data.ranking.map((r, i) => (
                      <Press key={r.attemptId} row gap={12} onPress={() => go('result', { id: r.attemptId })}>
                        <T size={17} w={800} center style={{ width: 34 }}>
                          {r.rank}
                        </T>
                        <Avatar uri={r.avatar} name={r.name} size={40} bg={TINTS[i % TINTS.length]} />
                        <Col flex>
                          <T size={17} w={700} lines={1}>
                            {r.name}
                          </T>
                          <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                            {[`${mark(r.score)} of ${mark(r.max)}`, `percentile ${mark(r.percentile)}`, r.pending ? 'not all marked' : ''].filter(Boolean).join(' · ')}
                          </T>
                        </Col>
                        <Icon name="chevron" size={20} stroke={2.5} />
                      </Press>
                    ))
                    : data.questions.map((q) => <QuestionCard key={q._id} q={q} data={data} of={s.of} />)}
                </>
              }
            />
          </>
        )}
      </Body>
    </Screen>
  );
}

/** How many students are in each tenth of the marks. */
function Spread({ spread, max }: { spread: number[]; max: number }) {
  const most = Math.max(1, ...spread);
  return (
    <Card lift={4} gap={8}>
      <T size={15} lh={20} w={800}>
        Students by marks
      </T>
      <Row gap={4} style={{ alignItems: 'flex-end', height: 96 }}>
        {spread.map((n, i) => (
          <View
            key={i}
            accessible
            accessibilityLabel={`${mark((max * i) / 10)} to ${mark((max * (i + 1)) / 10)} marks: ${plural(n, 'student')}`}
            style={{ flex: 1, alignItems: 'center', gap: 2 }}
          >
            <T size={12} lh={16} w={700}>
              {n || ''}
            </T>
            <View style={{ width: '100%', height: n ? Math.max(6, (n / most) * 74) : 3, borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: n ? c.link : c.line }} />
          </View>
        ))}
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        {[0, max / 2, max].map((n) => (
          <T key={n} size={13} lh={17} w={600} color={c.soft}>
            {mark(n)}
          </T>
        ))}
      </Row>
    </Card>
  );
}

function QuestionCard({ q, data, of }: { q: Question; data: Data; of: number }) {
  const [open, setOpen] = useState(false);
  const number = data.questions.filter((x) => x.sectionId === q.sectionId).indexOf(q) + 1;
  const written = q.type === 'DESCRIPTIVE';
  const share = (n: number) => Math.round((n / (of || 1)) * 100);
  const right = share(q.count.right);
  // The wrong option most students fell for.
  const tempting = Object.entries(q.chosen)
    .filter(([k, n]) => n && !q.correct.includes(k))
    .sort((a, b) => b[1] - a[1])[0]?.[0];
  return (
    <Card lift={4} gap={10}>
      <Press row gap={10} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ alignItems: 'flex-start' }}>
        <Col flex gap={4}>
          <T size={13} lh={17} w={700} color={c.soft} lines={1}>
            {[`Question ${number}`, data.questions.some((x) => x.sectionId !== q.sectionId) ? q.section : ''].filter(Boolean).join(' · ')}
          </T>
          {open ? null : (
            <Words size={15} lh={21} w={600} lines={2}>
              {q.text || 'Picture'}
            </Words>
          )}
        </Col>
        <Tag
          title={written ? `${mark(q.average)} of ${mark(q.marks)}` : `${right}% right`}
          bg={written ? c.blue : right >= 70 ? c.green : right >= 40 ? c.yellow : c.coral}
        />
      </Press>
      {open ? (
        <>
          <PassageCard passage={passageOf(q, data.passages)} />
          <QuestionText q={q} />
          {q.cancelled ? <Tag title="Cancelled · full marks for everyone" bg={c.yellow} /> : null}
          {q.options.map((o, i) => (
            <Row key={o.key} gap={10} style={{ alignItems: 'flex-start' }}>
              <T w={800} color={q.correct.includes(o.key) ? c.good : c.soft} style={{ width: 18 }}>
                {letterAt(i)}
              </T>
              <Col flex gap={4}>
                <OptionText o={o} />
                <View style={{ height: 8, borderRadius: 4, backgroundColor: c.line, overflow: 'hidden' }}>
                  <View style={{ width: `${share(q.chosen[o.key])}%`, height: 8, backgroundColor: q.correct.includes(o.key) ? c.good : o.key === tempting ? c.bad : c.soft }} />
                </View>
              </Col>
              <T size={14} w={700} style={{ minWidth: 38, textAlign: 'right' }}>
                {`${share(q.chosen[o.key])}%`}
              </T>
            </Row>
          ))}
          {q.type === 'NUMERIC' ? <Tag title={`Right answer: ${answerText(q, q.correct)}`} bg={c.green} /> : null}
          <T size={14} lh={19} w={600}>
            {[
              written ? '' : `${q.count.right} right`,
              q.count.partial ? `${q.count.partial} partly` : '',
              written ? '' : `${q.count.wrong} wrong`,
              q.count.marked ? `${q.count.marked} marked` : '',
              q.count.pending ? `${q.count.pending} to mark` : '',
              `${q.count.skipped} skipped`,
              `average ${mark(q.average)} of ${mark(q.marks)}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </T>
        </>
      ) : null}
    </Card>
  );
}
