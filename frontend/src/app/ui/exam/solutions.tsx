import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useLoad, Waiting } from '@/ui/data';
import { type FullQuestion, mark } from '@/ui/exams';
import { back, Body, Button, Card, Footer, Header, IconButton, Option, Row, Screen, T, Tag } from '@/ui/kit';
import { c } from '@/ui/theme';

type Solved = FullQuestion & {
  section: string;
  selected: string[];
  answer: string;
  state: 'right' | 'wrong' | 'skipped' | 'pending' | 'marked';
  awarded: number | null;
  feedback: string;
};

const letters = (keys: string[]) => keys.map((k) => `(${k.toLowerCase()})`).join(' ');

/** Design 27: Solutions review */
export default function SolutionsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<{ title: string; questions: Solved[] }>(id ? `/exams/attempts/${id}/solutions` : null);
  const [at, setAt] = useState(0);
  const q = data?.questions[at];
  const total = data?.questions.length ?? 0;
  const written = q?.type === 'DESCRIPTIVE';
  // Numbers start again at 1 in every section.
  const inSection = data?.questions.filter((x) => x.sectionId === q?.sectionId) ?? [];
  return (
    <Screen>
      <Header title="Solutions" subtitle={q ? [`Question ${inSection.indexOf(q) + 1} of ${inSection.length}`, q.section].filter(Boolean).join(' · ') : undefined} />
      <Body>
        {!data || !q ? (
          <Waiting error={id ? error : 'Open an exam from My exams.'} retry={reload} />
        ) : (
          <View key={q._id} style={{ gap: 14 }}>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              {q.state === 'skipped' ? <Tag title="Skipped" /> : null}
              {!written && q.state !== 'skipped' ? (
                <Tag title={`You chose ${letters(q.selected)}`} bg={q.state === 'right' ? c.green : c.coral} />
              ) : null}
              {!written ? <Tag title={`Right answer: ${letters(q.correct)}`} bg={c.green} /> : null}
              {q.state === 'pending' ? <Tag title="Not marked yet" bg={c.yellow} /> : null}
              {q.awarded !== null ? (
                <Tag title={`${q.awarded > 0 ? '+' : q.awarded < 0 ? '−' : ''}${mark(Math.abs(q.awarded))} of ${mark(q.marks)}`} />
              ) : null}
            </Row>
            <Card pad={16} lift={5}>
              <T size={17} lh={25} w={600}>
                {q.text}
              </T>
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
                    <T size={16} lh={23}>
                      {q.modelAnswer}
                    </T>
                  </Card>
                ) : null}
              </>
            ) : (
              <>
                <View style={{ gap: 10 }}>
                  {q.options.map((o) => {
                    const right = q.correct.includes(o.key);
                    const chosen = q.selected.includes(o.key);
                    return (
                      <Option
                        key={o.key}
                        letter={o.key.toLowerCase()}
                        square={q.type === 'MULTIPLE_CORRECT'}
                        tone={right ? 'right' : chosen ? 'wrong' : 'plain'}
                        icon={right ? 'check' : chosen ? 'close' : undefined}
                      >
                        {o.text}
                      </Option>
                    );
                  })}
                </View>
                {q.explanation ? (
                  <Card bg={c.blue} lift={4} gap={6}>
                    <T size={15} w={800}>
                      Why
                    </T>
                    <T size={16} lh={23}>
                      {q.explanation}
                    </T>
                  </Card>
                ) : null}
              </>
            )}
          </View>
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
