import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import api from '@/services/api';
import { useFresh, useLoad, Waiting } from '@/ui/data';
import { answerText, type FullQuestion, letterAt, mark, numberOf, type Passage, rightText } from '@/ui/exams';
import { back, Body, Button, Card, Footer, Header, IconButton, Option, Press, Row, Screen, T, Tag } from '@/ui/kit';
import { Words } from '@/ui/maths';
import { OptionText, PassageCard, passageOf, QuestionText } from '@/ui/question';
import { c, shadow } from '@/ui/theme';
import { Split, useKeys, useWide } from '@/ui/wide';

type Solved = FullQuestion & {
  section: string;
  selected: string[];
  answer: string;
  state: 'right' | 'wrong' | 'partial' | 'skipped' | 'pending' | 'marked' | 'cancelled' | 'unkeyed';
  awarded: number | null;
  feedback: string;
  bookmarked: boolean;
};

/** Design 27: Solutions review */
export default function SolutionsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, viewing, reload } = useLoad<{ title: string; passages: Passage[]; questions: Solved[] }>(id ? `/exams/attempts/${id}/solutions` : null);
  useFresh(reload);
  const [at, setAt] = useState(0);
  // Bookmarks changed here, by question. A bookmarked question is kept in Revision.
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  useEffect(() => setMarks({}), [data]);
  const q = data?.questions[at];
  const kept = q ? (marks[q._id] ?? q.bookmarked) : false;
  const keep = () => {
    if (!q) return;
    setMarks((m) => ({ ...m, [q._id]: !kept }));
    api.put(`/practice/bookmarks/${q._id}`, { on: !kept }).catch(() => setMarks((m) => ({ ...m, [q._id]: kept })));
  };
  const total = data?.questions.length ?? 0;
  const wide = useWide();
  useKeys((key) => {
    const to = key === 'ArrowRight' ? at + 1 : key === 'ArrowLeft' ? at - 1 : -1;
    if (to < 0 || to >= total) return false;
    setAt(to);
    return true;
  });
  const written = q?.type === 'DESCRIPTIVE';
  // Numbers start again at 1 in every section.
  const inSection = data?.questions.filter((x) => x.sectionId === q?.sectionId) ?? [];
  return (
    <Screen size="page">
      <Header
        title="Solutions"
        subtitle={q ? [`Question ${numberOf(q, inSection)}${q.label ? '' : ` of ${inSection.length}`}`, q.section].filter(Boolean).join(' · ') : undefined}
        right={
          q && !viewing && !written && !q.cancelled && q.correct.length ? (
            <IconButton icon="bookmark" label={kept ? 'Remove bookmark' : 'Bookmark'} bg={kept ? c.yellow : c.white} onPress={keep} />
          ) : undefined
        }
      />
      <Body>
        {!data || !q ? (
          <Waiting error={id ? error : 'Open an exam from My exams.'} retry={reload} />
        ) : (
          <Split
            width={300}
            main={
              <View key={q._id} style={{ gap: 14 }}>
                <Row gap={8} style={{ flexWrap: 'wrap' }}>
                  {q.state === 'skipped' ? <Tag title="Skipped" /> : null}
                  {q.cancelled ? <Tag title={q.dropped ? 'Dropped · not counted' : 'Cancelled · full marks for everyone'} bg={c.yellow} /> : null}
                  {!written && !q.cancelled && !q.correct.length ? <Tag title="No official answer" bg={c.yellow} /> : null}
                  {!written && q.selected.length ? (
                    <Tag title={`${q.type === 'NUMERIC' ? 'You wrote' : 'You chose'} ${answerText(q, q.selected)}`} bg={q.cancelled || q.state === 'unkeyed' ? c.white : q.state === 'right' ? c.green : q.state === 'partial' ? c.yellow : c.coral} />
                  ) : null}
                  {!written && !q.cancelled && q.correct.length ? <Tag title={`Right answer: ${rightText(q, q.correct, q.also)}`} bg={c.green} /> : null}
                  {q.corrected && !q.cancelled ? <Tag title="Corrected" bg={c.blue} /> : null}
                  {q.state === 'pending' ? <Tag title="Not marked yet" bg={c.yellow} /> : null}
                  {q.awarded !== null ? (
                    <Tag title={`${q.awarded > 0 ? '+' : q.awarded < 0 ? '−' : ''}${mark(Math.abs(q.awarded))} of ${mark(q.marks)}`} />
                  ) : null}
                </Row>
                <PassageCard passage={passageOf(q, data.passages)} />
                <Card pad={16} lift={5} gap={10}>
                  <QuestionText q={q} />
                </Card>
                {written ? (
                  <>
                    <Card lift={4} gap={6}>
                      <T size={15} w={800}>
                        Your answer
                      </T>
                      <T size={16} lh={23} color={q.answer.trim() ? c.ink : c.soft}>
                        {q.answer.trim() || 'You did not answer this one.'}
                      </T>
                    </Card>
                    {q.feedback ? (
                      <Card bg={c.yellow} lift={4} gap={6}>
                        <T size={15} w={800}>
                          Feedback
                        </T>
                        <T size={16} lh={23}>
                          {q.feedback}
                        </T>
                      </Card>
                    ) : null}
                    {q.modelAnswer ? (
                      <Card bg={c.blue} lift={4} gap={6}>
                        <T size={15} w={800}>
                          Model answer
                        </T>
                        <Words size={16} lh={23}>
                          {q.modelAnswer}
                        </Words>
                      </Card>
                    ) : null}
                  </>
                ) : (
                  <>
                    <View style={{ gap: 10 }}>
                      {q.options.map((o, i) => {
                        const right = !q.cancelled && [q.correct, ...q.also].some((a) => a.includes(o.key));
                        const chosen = q.selected.includes(o.key);
                        return (
                          <Option
                            key={o.key}
                            letter={letterAt(i)}
                            square={q.type === 'MULTIPLE_CORRECT'}
                            tone={right ? 'right' : !chosen ? 'plain' : q.cancelled || q.state === 'unkeyed' ? 'picked' : 'wrong'}
                            icon={right ? 'check' : chosen && !q.cancelled && q.state !== 'unkeyed' ? 'close' : undefined}
                          >
                            <OptionText o={o} />
                          </Option>
                        );
                      })}
                    </View>
                    {q.explanation ? (
                      <Card bg={c.blue} lift={4} gap={6}>
                        <T size={15} w={800}>
                          Why
                        </T>
                        <Words size={16} lh={23}>
                          {q.explanation}
                        </Words>
                      </Card>
                    ) : null}
                  </>
                )}
              </View>
            }
            side={wide ? <Numbers questions={data.questions} at={at} onPick={setAt} /> : null}
          />
        )}
      </Body>
      {q ? (
        <Footer>
          <IconButton
            icon="back"
            label="Previous question"
            onPress={at > 0 ? () => setAt(at - 1) : undefined}
            style={{ borderRadius: 14, opacity: at > 0 ? 1 : 0.4 }}
          />
          {at < total - 1 ? (
            <Button title="Next question" dark arrow flex onPress={() => setAt(at + 1)} />
          ) : (
            <Button title="Done" dark iconRight="check" flex onPress={back} />
          )}
        </Footer>
      ) : null}
    </Screen>
  );
}

const COLOUR: Record<Solved['state'], string> = { right: c.green, wrong: c.coral, partial: c.yellow, skipped: c.white, pending: c.blue, marked: c.blue, cancelled: c.line, unkeyed: c.line };
/** Every question with the colour of how it went. Only beside the question in a wide window. */
function Numbers({ questions, at, onPick }: { questions: Solved[]; at: number; onPick: (i: number) => void }) {
  const sections = [...new Set(questions.map((x) => x.sectionId))];
  return (
    <Card lift={4} gap={12}>
      {sections.map((id) => {
        const inside = questions.filter((x) => x.sectionId === id);
        return (
          <View key={String(id)} style={{ gap: 8 }}>
            {sections.length > 1 ? (
              <T size={14} lh={18} w={700} color={c.soft} lines={1}>
                {inside[0].section}
              </T>
            ) : null}
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {inside.map((x, n) => {
                const i = questions.indexOf(x);
                return (
                  <Press
                    key={x._id}
                    label={`Question ${x.label ?? n + 1}, ${x.state}`}
                    accessibilityState={{ selected: i === at }}
                    onPress={() => onPick(i)}
                    style={[{ width: 44, height: 40, borderRadius: 12, borderWidth: 2.5, borderColor: c.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: COLOUR[x.state] }, i === at && shadow(4)]}
                  >
                    <T size={(x.label?.length ?? 0) > 3 ? 12 : 15} lh={20} w={800}>
                      {x.label?.replace(' ', '') ?? n + 1}
                    </T>
                  </Press>
                );
              })}
            </Row>
          </View>
        );
      })}
    </Card>
  );
}
