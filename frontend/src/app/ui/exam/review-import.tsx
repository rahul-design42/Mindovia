import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { doubtText, type ExamForEditing, type FullQuestion, letterAt, mark, noAnswer, plural, swap, toCheck } from '@/ui/exams';
import { Body, Button, Card, Col, Field, Footer, go, Header, Link, Option, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { OptionText, PassageCard, passageOf, QuestionText } from '@/ui/question';
import { c } from '@/ui/theme';

const PAGE = 20;

/** Design 20: Review imported questions. Tick the right answers and look at what was doubtful; the rest is the exam editor. */
export default function ReviewImportScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<ExamForEditing>(id ? `/exams/${id}/edit` : null);
  return (
    <Screen>
      <Header title="Check questions" subtitle={data?.title} />
      {data ? (
        <Review key={data._id} exam={data} reload={reload} />
      ) : (
        <Body>
          <Waiting error={id ? error : 'Open an exam from My exams.'} retry={reload} />
        </Body>
      )}
    </Screen>
  );
}

function Review({ exam, reload }: { exam: ExamForEditing; reload: () => Promise<void> }) {
  const waiting = () => exam.questions.filter(toCheck).map((q) => q._id);
  // The list stays as it was when the tab was opened, so a question does not vanish under the finger that answers it.
  const [ids, setIds] = useState<string[] | null>(() => (waiting().length ? waiting() : null));
  const [tab] = useState(ids ? 0 : 1);
  const [shown, setShown] = useState(PAGE);
  const { busy, error, run } = useAction();
  const change = (work: () => Promise<unknown>) =>
    run(async () => {
      await work();
      await reload();
    });

  const choices = exam.questions.filter((q) => q.type !== 'DESCRIPTIVE');
  const [marks, setMarks] = useState(mark(choices[0]?.marks ?? 1));
  const [negative, setNegative] = useState(mark(choices[0]?.negativeMarks ?? 0));
  const amount = (v: string) => v.replace(/[^0-9.]/g, '').slice(0, 6);
  const differs = choices.some((q) => q.marks !== Number(marks) || q.negativeMarks !== Number(negative || 0));

  const left = exam.questions.filter(toCheck).length;
  const list = ids ? exam.questions.filter((q) => ids.includes(q._id)) : exam.questions;
  // Numbers start again at 1 in every section, as in the editor.
  const numberOf = (q: FullQuestion) => exam.questions.filter((x) => x.sectionId === q.sectionId).indexOf(q) + 1;
  const sectionOf = (q: FullQuestion) => exam.sections.find((s) => s._id === q.sectionId)?.title ?? '';

  return (
    <>
      <Body>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          <Tag title={plural(exam.questions.length, 'question')} bg={c.blue} />
          <Tag title={left ? `${left} to check` : 'Ready'} bg={left ? c.yellow : c.green} />
        </Row>
        {choices.length ? (
          <Card lift={4} gap={10}>
            <Row gap={12} style={{ alignItems: 'flex-start' }}>
              <Field label="Marks if right" value={marks} onChangeText={(v) => setMarks(amount(v))} keyboardType="decimal-pad" style={{ flex: 1 }} />
              <Field label="Taken off if wrong" value={negative} onChangeText={(v) => setNegative(amount(v))} keyboardType="decimal-pad" style={{ flex: 1 }} />
            </Row>
            {differs ? (
              <Button
                title="Use for all questions with options"
                height={42}
                off={busy || !(Number(marks) > 0)}
                onPress={() => change(() => api.put(`/exams/${exam._id}/marks`, { marks: Number(marks), negativeMarks: Number(negative || 0) }))}
              />
            ) : null}
          </Card>
        ) : null}
        <Tabs
          items={['To check', 'All']}
          initial={tab}
          onChange={(i) => {
            setIds(i === 0 ? waiting() : null);
            setShown(PAGE);
          }}
        />
        <Note bad text={error} />
        {list.slice(0, shown).map((q) => (
          <QuestionCard key={q._id} exam={exam} q={q} number={numberOf(q)} section={exam.sections.length > 1 ? sectionOf(q) : ''} busy={busy} change={change} />
        ))}
        {!list.length ? (
          <T w={600} color={c.soft} center>
            Nothing left to check
          </T>
        ) : null}
        {list.length > shown ? <Button title="Show more" onPress={() => setShown(shown + PAGE)} /> : null}
      </Body>
      <Footer>
        <Button title="Go to the exam" dark arrow flex onPress={() => swap('editExam', { id: exam._id })} />
      </Footer>
    </>
  );
}

function QuestionCard({
  exam,
  q,
  number,
  section,
  busy,
  change,
}: {
  exam: ExamForEditing;
  q: FullQuestion;
  number: number;
  section: string;
  busy: boolean;
  change: (work: () => Promise<unknown>) => Promise<boolean>;
}) {
  const path = `/exams/${exam._id}/questions/${q._id}/check`;
  const many = q.type === 'MULTIPLE_CORRECT';
  const pick = (key: string) => {
    const correct = !many ? [key] : q.correct.includes(key) ? q.correct.filter((k) => k !== key) : [...q.correct, key];
    if (correct.length && !(correct.length === q.correct.length && correct.every((k) => q.correct.includes(k)))) void change(() => api.put(path, { correct }));
  };
  const doubts = [...(noAnswer(q) ? ['Tap the right answer'] : []), ...doubtText(q)];
  return (
    <Card lift={4} gap={12}>
      <Row gap={10}>
        <T size={14} lh={18} w={700} color={c.soft} lines={1} style={{ flex: 1 }}>
          {[`Question ${number}`, section].filter(Boolean).join(' · ')}
        </T>
        <Link title="Edit" onPress={() => go('editQuestion', { id: exam._id, q: q._id })} />
      </Row>
      {doubts.length ? (
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {doubts.map((d) => (
            <Tag key={d} title={d} bg={c.yellow} />
          ))}
        </Row>
      ) : null}
      <PassageCard passage={passageOf(q, exam.passages)} />
      <QuestionText q={q} lh={24} />
      {q.options.length ? (
        <Col gap={8}>
          {q.options.map((o, i) => {
            const right = q.correct.includes(o.key);
            return (
              <Option
                key={o.key}
                letter={letterAt(i)}
                square={many}
                tone={right ? 'right' : 'plain'}
                icon={right ? 'check' : undefined}
                onPress={() => (busy ? undefined : pick(o.key))}
              >
                <OptionText o={o} />
              </Option>
            );
          })}
        </Col>
      ) : null}
      {q.doubts.length ? <Button title="Looks fine" icon="check" height={42} off={busy} onPress={() => change(() => api.put(path, { checked: true }))} /> : null}
    </Card>
  );
}
