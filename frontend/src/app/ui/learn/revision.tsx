import { useState } from 'react';

import { Empty, TINTS, useLoad, Waiting } from '@/ui/data';
import { ago, answerText, type QuestionType } from '@/ui/exams';
import { Body, Button, Card, Footer, go, Header, Press, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { Words } from '@/ui/maths';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

type Item = {
  type: QuestionType;
  options: { key: string }[];
  _id: string;
  text: string;
  subject: string;
  topic: string;
  wrong: number;
  state: 'right' | 'wrong' | 'skipped' | null;
  picked: string[];
  lastAt: string | null;
  bookmarked: boolean;
};
type List = { total: number; questions: Item[] };
const KINDS = ['due', 'mistakes', 'bookmarks'] as const;
/** A sitting is at most this long. */
const MOST = 50;

const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
/** The same subject always gets the same colour. */
const tint = (subject: string) => TINTS[[...subject].reduce((n, ch) => n + ch.charCodeAt(0), 0) % TINTS.length];

/** Design 16: Revision */
export default function RevisionScreen() {
  const { data, error, reload } = useLoad<Record<(typeof KINDS)[number], List>>('/practice/revision');
  const [tab, setTab] = useState(0);
  const list = data?.[KINDS[tab]];
  const n = Math.min(list?.total ?? 0, MOST);
  return (
    <Screen size="page">
      <Header title="Revision" />
      <Body>
        <Tabs
          items={[`Due today ${data?.due.total ?? ''}`, `Mistakes ${data?.mistakes.total ?? ''}`, `Bookmarks ${data?.bookmarks.total ?? ''}`].map(
            (t) => t.trim(),
          )}
          onChange={setTab}
        />
        {!list ? (
          <Waiting error={error} retry={reload} />
        ) : !list.questions.length ? (
          <Empty
            icon="bookmark"
            title={['Nothing due', 'No mistakes to revise', 'No bookmarks'][tab]}
            text={
              ['Questions you miss come back here.', 'Questions you get wrong or skip are kept here.', 'Bookmark a question from its solution.'][tab]
            }
          />
        ) : (
          <Grid min={400}>
            {list.questions.map((q) => (
              <Press key={q._id} onPress={() => go('session', { q: q._id })}>
                <Card pad={16} lift={4} gap={8}>
                  <Row gap={8} style={{ flexWrap: 'wrap' }}>
                    {q.subject ? <Tag title={q.subject} bg={tint(q.subject)} /> : null}
                    {q.wrong ? <Tag title={`Wrong ${times(q.wrong)}`} bg={c.coral} /> : q.state === 'skipped' ? <Tag title="Skipped" /> : null}
                    {q.bookmarked ? <Tag title="Bookmarked" bg={c.yellow} /> : null}
                  </Row>
                  <Words size={17} lh={24} w={600} lines={4}>
                    {q.text || 'A question with a picture'}
                  </Words>
                  {q.state ? (
                    <T size={14} lh={18} w={600} color={c.soft}>
                      Last tried {ago(q.lastAt)} · {q.picked.length ? `your answer: ${answerText(q, q.picked)}` : 'you skipped it'}
                    </T>
                  ) : null}
                </Card>
              </Press>
            ))}
          </Grid>
        )}
      </Body>
      {n ? (
        <Footer>
          <Button
            title={[`Revise ${n} due today`, `Revise ${n} mistake${n === 1 ? '' : 's'}`, `Revise ${n} bookmark${n === 1 ? '' : 's'}`][tab]}
            dark
            arrow
            flex
            onPress={() => go('session', { from: KINDS[tab] })}
          />
        </Footer>
      ) : null}
    </Screen>
  );
}
