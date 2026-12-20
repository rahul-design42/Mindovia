import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import api from '@/services/api';
import { Empty, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { mark, type Passage, type Pic } from '@/ui/exams';
import { MarkStepper } from '@/ui/inputs';
import { back, Body, Button, Card, Field, Footer, Header, IconButton, Link, Row, Screen, T } from '@/ui/kit';
import { Words } from '@/ui/maths';
import { PassageCard, QuestionText } from '@/ui/question';
import { c } from '@/ui/theme';

type Written = { questionId: string; text: string; image: Pic | null; passageId: string | null; max: number; modelAnswer: string; answer: string; awarded: number | null; feedback: string };
type Data = { attemptId: string; examId: string; title: string; name: string; own: boolean; passages: Passage[]; answers: Written[] };

/** Design 30: Evaluate answers. Goes through the written answers of one attempt. */
export default function EvaluateScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<Data>(id ? `/exams/attempts/${id}/evaluation` : null);
  const [at, setAt] = useState(0);
  const a = data?.answers[at];
  const first = data?.name.split(' ')[0] ?? '';
  return (
    <Screen>
      <Header title="Evaluate" subtitle={data && a ? `${at + 1} of ${data.answers.length} · ${data.own ? data.title : data.name}` : data?.title} />
      {!data ? (
        <Body>
          <Waiting error={id ? error : 'Open a submission first.'} retry={reload} />
        </Body>
      ) : !a ? (
        <Body>
          <Empty icon="check" title="Nothing to mark" text="This attempt has no written answers." />
        </Body>
      ) : (
        <Marking
          key={a.questionId}
          attemptId={data.attemptId}
          answer={a}
          passage={data.passages.find((p) => p._id === a.passageId)}
          whose={data.own ? 'Your answer' : `${first}'s answer`}
          feedbackLabel={data.own ? 'A note to yourself' : `Feedback for ${first}`}
          last={at === data.answers.length - 1}
          onBack={at > 0 ? () => setAt(at - 1) : undefined}
          onNext={() => (at === data.answers.length - 1 ? back() : setAt(at + 1))}
        />
      )}
    </Screen>
  );
}

function Marking({
  attemptId,
  answer,
  passage,
  whose,
  feedbackLabel,
  last,
  onBack,
  onNext,
}: {
  attemptId: string;
  answer: Written;
  passage?: Passage;
  whose: string;
  feedbackLabel: string;
  last: boolean;
  onBack?: () => void;
  onNext: () => void;
}) {
  const whole = Math.floor(answer.max);
  const [marks, setMarks] = useState(Math.min(whole, Math.round(answer.awarded ?? 0)));
  const [feedback, setFeedback] = useState(answer.feedback);
  const [showModel, setShowModel] = useState(false);
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      await api.put(`/exams/attempts/${attemptId}/evaluation/${answer.questionId}`, { marks, feedback });
      onNext();
    });
  return (
    <>
      <Body>
        <PassageCard passage={passage} />
        <Card lift={4} gap={8}>
          <T size={14} lh={18} w={700} color={c.soft}>{`Question · ${mark(answer.max)} marks`}</T>
          <QuestionText q={answer} lh={24} w={700} />
        </Card>
        <T size={14} lh={18} w={700}>
          {whose}
        </T>
        <View style={{ borderWidth: 2.5, borderColor: c.ink, borderRadius: 16, backgroundColor: c.white, padding: 14 }}>
          <T size={16} lh={24}>
            {answer.answer}
          </T>
        </View>
        {answer.modelAnswer ? (
          showModel ? (
            <Card bg={c.blue} lift={4} gap={6}>
              <T size={15} w={800}>
                Model answer
              </T>
              <Words size={16} lh={23}>
                {answer.modelAnswer}
              </Words>
            </Card>
          ) : (
            <Link title="Show the model answer" onPress={() => setShowModel(true)} style={{ alignSelf: 'flex-start' }} />
          )
        ) : null}
        <Row gap={12} style={{ justifyContent: 'space-between' }}>
          <T size={19} lh={24} w={800}>
            Marks
          </T>
          <Row gap={12}>
            <MarkStepper initial={marks} max={whole} onChange={setMarks} />
          </Row>
        </Row>
        <Field
          label={feedbackLabel}
          value={feedback}
          onChangeText={setFeedback}
          maxLength={2000}
          multiline
          boxStyle={{ minHeight: 70, paddingVertical: 10 }}
        />
        <Note bad text={error} />
      </Body>
      <Footer>
        <IconButton icon="back" label="Previous answer" onPress={onBack} style={{ borderRadius: 14, opacity: onBack ? 1 : 0.4 }} />
        <Button title={busy ? 'Saving…' : last ? 'Save and finish' : 'Save and next'} dark arrow flex off={busy} onPress={save} />
      </Footer>
    </>
  );
}
