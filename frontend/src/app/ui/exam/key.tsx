import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { type ExamForEditing, type FullQuestion, answerText, letterAt, plural } from '@/ui/exams';
import { CheckLine } from '@/ui/inputs';
import { back, Body, Button, Card, Footer, Header, Option, Row, Screen, Tag } from '@/ui/kit';
import { NumberField, OptionText, PassageCard, passageOf, QuestionText } from '@/ui/question';
import { c } from '@/ui/theme';

/** The right answer of a question in a published exam, for putting a mistake right. Params: id (exam), q (question). */
export default function AnswerKeyScreen() {
  const { id, q } = useLocalSearchParams<{ id?: string; q?: string }>();
  const { data, error, viewing, reload } = useLoad<ExamForEditing>(id ? `/exams/${id}/edit` : null);
  const question = data?.questions.find((x) => x._id === q);
  return (
    <Screen>
      {data && question ? (
        <Key key={question._id} exam={data} q={question} viewing={viewing} />
      ) : (
        <>
          <Header title="Right answer" />
          <Body>
            <Waiting error={data ? 'This question is no longer in the exam.' : id ? error : 'Open an exam first.'} retry={reload} />
          </Body>
        </>
      )}
    </Screen>
  );
}

function Key({ exam, q, viewing }: { exam: ExamForEditing; q: FullQuestion; viewing: boolean }) {
  const [correct, setCorrect] = useState(q.correct);
  const [cancelled, setCancelled] = useState(q.cancelled);
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  const written = q.type === 'DESCRIPTIVE';
  const many = q.type === 'MULTIPLE_CORRECT';
  const number = q.type === 'NUMERIC';
  const section = exam.sections.find((s) => s._id === q.sectionId)?.title;
  const place = exam.questions.filter((x) => x.sectionId === q.sectionId).indexOf(q) + 1;
  const pick = (key: string) => setCorrect(!many ? [key] : correct.includes(key) ? correct.filter((k) => k !== key) : [...correct, key].sort());
  const given = correct.map((x) => x.trim()).filter(Boolean);
  const keyChanged = given.join() !== q.correct.join();
  const changed = keyChanged || cancelled !== q.cancelled;
  const save = async () => {
    const done = await run(() =>
      api.put(`/exams/${exam._id}/questions/${q._id}/key`, { cancelled, ...(keyChanged ? { correct: given } : {}) }, { timeout: 120_000 }),
    );
    setSure(false);
    if (done) back();
  };
  return (
    <>
      <Header title={`Question ${place}`} subtitle={section} />
      <Body>
        {q.corrected ? <Tag title="Corrected before" bg={c.blue} style={{ alignSelf: 'flex-start' }} /> : null}
        <PassageCard passage={passageOf(q, exam.passages)} />
        <Card pad={16} lift={5} gap={10}>
          <QuestionText q={q} />
        </Card>
        {written ? null : number ? (
          <Row gap={12} style={{ alignItems: 'flex-end', opacity: cancelled ? 0.5 : 1 }}>
            <NumberField label="Right answer" value={correct[0] ?? ''} onChange={(v) => setCorrect([v, correct[1] ?? ''])} off={cancelled || viewing} />
            <NumberField label="Up to, if a range" value={correct[1] ?? ''} onChange={(v) => setCorrect([correct[0] ?? '', v])} off={cancelled || viewing} />
          </Row>
        ) : (
          <View style={{ gap: 10, opacity: cancelled ? 0.5 : 1 }}>
            {q.options.map((o, i) => {
              const on = !cancelled && correct.includes(o.key);
              return (
                <Option
                  key={o.key}
                  letter={letterAt(i)}
                  square={many}
                  tone={on ? 'right' : 'plain'}
                  icon={on ? 'check' : undefined}
                  onPress={cancelled || viewing ? undefined : () => pick(o.key)}
                >
                  <OptionText o={o} />
                </Option>
              );
            })}
          </View>
        )}
        {viewing ? (cancelled ? <Note text="Cancelled: full marks for everyone" /> : null) : <CheckLine title="Cancel it: full marks for everyone" on={cancelled} onChange={setCancelled} />}
        <Note bad text={error} />
      </Body>
      {viewing ? null : <Footer>
        <Button title="Save" dark iconRight="check" flex off={busy || !changed || (!written && !given.length)} onPress={() => setSure(true)} />
      </Footer>}
      <Confirm
        open={sure}
        title={cancelled ? 'Cancel this question?' : written ? 'Count this question again?' : `Make ${answerText(q, given)} the right answer?`}
        text={exam.attempts ? `${plural(exam.attempts, 'attempt')} will be marked again.` : ''}
        yes={busy ? 'Marking…' : 'Yes'}
        busy={busy}
        onYes={save}
        onNo={() => setSure(false)}
      />
    </>
  );
}
