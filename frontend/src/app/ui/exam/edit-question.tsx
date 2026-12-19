import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { type ExamForEditing, type FullQuestion, mark, TYPE_NAMES, TYPES } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { back, Body, Button, Col, Field, Footer, Header, IconButton, Link, Press, Row, Screen, T, Tabs, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
const FEWEST = 2;
type Choice = { text: string; right: boolean };

/** Design 22: Question editor. Params: id (exam), then q (a question to change) or section (where a new one goes). */
export default function EditQuestionScreen() {
  const { id, q, section } = useLocalSearchParams<{ id?: string; q?: string; section?: string }>();
  const { data, error, reload } = useLoad<ExamForEditing>(id ? `/exams/${id}/edit` : null);
  const existing = data?.questions.find((x) => x._id === q);
  const sectionId = existing?.sectionId ?? section;
  const ready = data && sectionId && (!q || existing);
  return (
    <Screen>
      {ready ? (
        <Form key={q ?? 'new'} exam={data} sectionId={sectionId} existing={existing} />
      ) : (
        <>
          <Header title="Question" />
          <Body>
            <Waiting error={data ? 'This question is no longer in the exam.' : id ? error : 'Open an exam from My exams.'} retry={reload} />
          </Body>
        </>
      )}
    </Screen>
  );
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Earlier subjects or topics that start with what has been typed. Tapping one fills it in. */
function Suggestions({ items, typed, onPick }: { items: string[]; typed: string; onPick: (v: string) => void }) {
  const show = items.filter((x) => !same(x, typed) && x.toLowerCase().startsWith(typed.trim().toLowerCase())).slice(0, 6);
  if (!show.length) return null;
  return (
    <Row gap={8} style={{ flexWrap: 'wrap' }}>
      {show.map((x) => (
        <Press key={x} label={x} onPress={() => onPick(x)} hitSlop={4}>
          <Tag title={x} />
        </Press>
      ))}
    </Row>
  );
}

function Form({ exam, sectionId, existing }: { exam: ExamForEditing; sectionId: string; existing?: FullQuestion }) {
  // A new question starts with the marks of the one before it, which is usually what is wanted.
  const last = exam.questions.filter((x) => x.type !== 'DESCRIPTIVE').at(-1);
  const [type, setType] = useState(existing ? TYPES.indexOf(existing.type) : 0);
  const [text, setText] = useState(existing?.text ?? '');
  const [options, setOptions] = useState<Choice[]>(() =>
    existing?.options.length
      ? existing.options.map((o) => ({ text: o.text, right: existing.correct.includes(o.key) }))
      : LETTERS.slice(0, 4).map(() => ({ text: '', right: false })),
  );
  const [marks, setMarks] = useState(mark(existing?.marks ?? last?.marks ?? 1));
  const [negative, setNegative] = useState(mark(existing?.negativeMarks ?? last?.negativeMarks ?? 0));
  const [explanation, setExplanation] = useState(existing?.explanation ?? '');
  const [model, setModel] = useState(existing?.modelAnswer ?? '');
  // A new question starts under the subject and topic of the one before it in its section.
  const before = exam.questions.filter((x) => x.sectionId === sectionId).at(-1);
  const [subject, setSubject] = useState(existing?.subject ?? before?.subject ?? '');
  const [topic, setTopic] = useState(existing?.topic ?? before?.topic ?? '');
  const [sure, setSure] = useState(false);
  const [missing, setMissing] = useState('');
  const { busy, error, run } = useAction();

  const written = TYPES[type] === 'DESCRIPTIVE';
  const many = TYPES[type] === 'MULTIPLE_CORRECT';
  // Numbers start again at 1 in every section.
  const inSection = exam.questions.filter((x) => x.sectionId === sectionId);
  const number = existing ? inSection.findIndex((x) => x._id === existing._id) + 1 : inSection.length + 1;
  const sectionName = exam.sections.find((s) => s._id === sectionId)?.title;
  const pick = (at: number) => setOptions(options.map((o, i) => (many ? (i === at ? { ...o, right: !o.right } : o) : { ...o, right: i === at })));
  const changeType = (i: number) => {
    setType(i);
    // One right answer only: keep the first that was ticked.
    if (TYPES[i] === 'SINGLE_CORRECT') {
      const first = options.findIndex((o) => o.right);
      setOptions(options.map((o, at) => ({ ...o, right: at === first })));
    }
  };
  const amount = (v: string) => v.replace(/[^0-9.]/g, '').slice(0, 6);
  // Once the subject is one used before, its topics are offered instead.
  const known = exam.tags.find((t) => same(t.subject, subject));

  /** What still has to be filled in, or nothing when the question is complete. */
  const whatIsMissing = () => {
    if (!text.trim()) return 'Write the question.';
    if (!written && options.some((o) => !o.text.trim())) return 'Fill in every option, or remove the ones you do not need.';
    if (!written && !options.some((o) => o.right)) return many ? 'Mark the right answers.' : 'Mark the right answer.';
    if (!(Number(marks) > 0)) return 'Give the marks for this question.';
    return '';
  };
  const save = () => {
    const problem = whatIsMissing();
    if (problem) return setMissing(problem);
    void run(async () => {
      const body = {
        sectionId,
        type: TYPES[type],
        text,
        options: options.map((o) => o.text),
        correct: options.flatMap((o, i) => (o.right ? [LETTERS[i]] : [])),
        marks: Number(marks),
        negativeMarks: Number(negative || 0),
        explanation,
        modelAnswer: model,
        subject,
        topic,
      };
      if (existing) await api.patch(`/exams/${exam._id}/questions/${existing._id}`, body);
      else await api.post(`/exams/${exam._id}/questions`, body);
      back();
    });
  };
  const remove = () =>
    run(async () => {
      await api.delete(`/exams/${exam._id}/questions/${existing!._id}`);
      back();
    });

  return (
    <>
      <Header
        title={`Question ${number}`}
        subtitle={sectionName}
        right={existing ? <IconButton icon="trash" label="Delete question" onPress={() => setSure(true)} /> : undefined}
      />
      <Body>
        <Tabs items={TYPE_NAMES} initial={type} onChange={changeType} />
        <Field label="Question" value={text} onChangeText={setText} maxLength={5000} multiline boxStyle={{ minHeight: 110 }} />
        {written ? (
          <Field
            label="Model answer, shown in solutions"
            value={model}
            onChangeText={setModel}
            maxLength={10000}
            multiline
            boxStyle={{ minHeight: 110 }}
          />
        ) : (
          <Col gap={10}>
            <T size={14} lh={18} w={700}>
              {many ? 'Options · tick every right answer' : 'Options · tick the right answer'}
            </T>
            {options.map((o, i) => {
              const letter = LETTERS[i].toLowerCase();
              return (
                <Row key={i} gap={10}>
                  <Pressable
                    accessibilityRole={many ? 'checkbox' : 'radio'}
                    accessibilityState={{ checked: o.right }}
                    accessibilityLabel={`Option ${letter} is right`}
                    onPress={() => pick(i)}
                    hitSlop={6}
                  >
                    {/* Square when several can be right, round when only one can. */}
                    <Tile size={34} radius={many ? 9 : 17} bg={o.right ? c.green : c.white}>
                      {o.right ? <Icon name="check" size={18} stroke={3.5} /> : null}
                    </Tile>
                  </Pressable>
                  <View style={{ flex: 1 }}>
                    <Field
                      left={
                        <T size={15} lh={20} w={800} color={c.soft}>
                          {letter}
                        </T>
                      }
                      right={
                        options.length > FEWEST ? (
                          <Press label={`Remove option ${letter}`} onPress={() => setOptions(options.filter((_, at) => at !== i))} hitSlop={10}>
                            <Icon name="close" size={18} stroke={2.5} color={c.soft} />
                          </Press>
                        ) : undefined
                      }
                      accessibilityLabel={`Option ${letter}`}
                      placeholder={`Option ${letter}`}
                      value={o.text}
                      onChangeText={(v) => setOptions(options.map((x, at) => (at === i ? { ...x, text: v } : x)))}
                      maxLength={1000}
                    />
                  </View>
                </Row>
              );
            })}
            {options.length < LETTERS.length ? (
              <Link
                title="Add an option"
                onPress={() => setOptions([...options, { text: '', right: false }])}
                style={{ alignSelf: 'flex-start', marginLeft: 44 }}
              />
            ) : null}
          </Col>
        )}
        <Row gap={12} style={{ alignItems: 'flex-start' }}>
          <Field
            label={written ? 'Marks' : 'Marks if right'}
            value={marks}
            onChangeText={(v) => setMarks(amount(v))}
            keyboardType="decimal-pad"
            style={{ flex: 1 }}
          />
          {written ? null : (
            <Field
              label="Taken off if wrong"
              value={negative}
              onChangeText={(v) => setNegative(amount(v))}
              keyboardType="decimal-pad"
              style={{ flex: 1 }}
            />
          )}
        </Row>
        <Col gap={8}>
          <Row gap={12} style={{ alignItems: 'flex-start' }}>
            <Field label="Subject" value={subject} onChangeText={setSubject} maxLength={60} style={{ flex: 1 }} />
            <Field label="Topic" value={topic} onChangeText={setTopic} maxLength={60} style={{ flex: 1 }} />
          </Row>
          {known ? (
            <Suggestions items={known.topics} typed={topic} onPick={setTopic} />
          ) : (
            <Suggestions items={exam.tags.map((t) => t.subject)} typed={subject} onPick={setSubject} />
          )}
        </Col>
        {written ? null : (
          <Field
            label="Why, shown in solutions"
            value={explanation}
            onChangeText={setExplanation}
            maxLength={5000}
            multiline
            boxStyle={{ minHeight: 80 }}
          />
        )}
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button title={busy ? 'Saving…' : 'Save question'} dark iconRight="check" flex off={busy} onPress={save} />
      </Footer>
      <Confirm open={!!missing} title="This question is not finished" text={missing} onNo={() => setMissing('')} />
      <Confirm
        open={sure}
        title="Delete this question?"
        yes={busy ? 'Deleting…' : 'Delete'}
        bad
        busy={busy}
        onYes={async () => {
          await remove();
          setSure(false);
        }}
        onNo={() => setSure(false)}
      />
    </>
  );
}
