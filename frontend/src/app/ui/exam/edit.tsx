import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { type ExamForEditing, type FullQuestion, answerText, mark, minutes, plural, type SectionName, toCheck, TYPE_NAMES, TYPES } from '@/ui/exams';
import { DragList } from '@/ui/drag';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Chips, Col, Field, go, Header, Link, Press, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { Words } from '@/ui/maths';
import { c } from '@/ui/theme';

/** Design 21: Exam editor */
export default function EditExamScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, viewing, reload } = useLoad<ExamForEditing>(id ? `/exams/${id}/edit` : null);
  return (
    <Screen>
      {data ? <Editor viewing={viewing} key={data._id} exam={data} reload={reload} /> : <Header title="Edit exam" />}
      {!data ? (
        <Body>
          <Waiting error={id ? error : 'Open an exam from My exams.'} retry={reload} />
        </Body>
      ) : null}
    </Screen>
  );
}

const LANGUAGES = ['english', 'hindi', 'bilingual'] as const;
const LANGUAGE_NAMES = ['English', 'Hindi', 'Bilingual'];

function Editor({ exam, viewing, reload }: { exam: ExamForEditing; viewing: boolean; reload: () => Promise<void> }) {
  const [title, setTitle] = useState(exam.title);
  const [time, setTime] = useState(String(exam.durationMinutes));
  const [description, setDescription] = useState(exam.description ?? '');
  const [rules, setRules] = useState((exam.instructions ?? []).join('\n'));
  const [language, setLanguage] = useState<string>(exam.language ?? 'english');
  const [openId, setOpenId] = useState<string | null>(exam.sections[0]?._id ?? null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const { busy, error, run } = useAction();
  const locked = exam.status !== 'draft';
  const left = exam.questions.filter(toCheck).length;

  const change = (work: () => Promise<unknown>) =>
    run(async () => {
      try {
        await work();
      } finally {
        await reload();
      }
    });
  const rulesList = (raw: string) =>
    raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  /** Saves exam details and rules if they were changed. False when the server refused them. */
  const saveDetails = async (nextLang = language) => {
    const body: { title?: string; durationMinutes?: number; description?: string; instructions?: string[]; language?: string } = {};
    if (title.trim() && title.trim() !== exam.title) body.title = title;
    if (Number(time) !== exam.durationMinutes) body.durationMinutes = Number(time);
    if (description.trim() !== (exam.description ?? '')) body.description = description.trim();
    const nextRules = rulesList(rules);
    if (nextRules.join('\n') !== (exam.instructions ?? []).join('\n')) body.instructions = nextRules;
    if (nextLang !== (exam.language ?? 'english')) body.language = nextLang;
    return Object.keys(body).length === 0 || change(() => api.patch(`/exams/${exam._id}`, body));
  };
  // The time may still be in the box, not yet saved, when Publish is pressed.
  const publish = async () => {
    if (await saveDetails()) go('publish', { id: exam._id });
  };
  // Sections and questions are saved as they are made; this saves the title and the time and says so.
  const [saved, setSaved] = useState(false);
  const save = async () => {
    if (!(await saveDetails())) return;
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };
  const addSection = () =>
    change(async () => {
      const { data } = (await api.post(`/exams/${exam._id}/sections`, { title: name })).data;
      setName('');
      setAdding(false);
      setOpenId(data._id);
    });

  return (
    <>
      <Header
        title={locked ? 'Exam' : 'Edit exam'}
        right={
          locked ? undefined : (
            <Row gap={8}>
              <Button title={saved ? 'Saved' : 'Save'} icon={saved ? 'check' : undefined} bg={saved ? c.green : c.white} height={44} padX={12} off={busy} onPress={save} />
              <Button title="Publish" dark height={44} padX={14} size={16} off={busy || exam.totalQuestions === 0} onPress={publish} />
            </Row>
          )
        }
      />
      <Body>
        {locked && !viewing ? <Note text="This exam is published, so only its right answers can be changed." /> : null}
        <Field label="Exam title" value={title} onChangeText={setTitle} onBlur={() => void saveDetails()} maxLength={150} editable={!locked} />
        <Field
          label="Time allowed, in minutes"
          value={time}
          onChangeText={(v) => setTime(v.replace(/[^0-9]/g, '').slice(0, 3))}
          onBlur={() => void saveDetails()}
          keyboardType="number-pad"
          editable={!locked}
        />
        <Field
          label="About this exam (optional)"
          placeholder="Syllabus, level, or a short note for students"
          value={description}
          onChangeText={setDescription}
          onBlur={() => void saveDetails()}
          multiline
          maxLength={2000}
          editable={!locked}
        />
        <Field
          label="Rules and instructions (optional)"
          placeholder={'One rule per line, shown before students start\ne.g. No calculators allowed\nRead each question carefully'}
          value={rules}
          onChangeText={setRules}
          onBlur={() => void saveDetails()}
          multiline
          maxLength={6000}
          editable={!locked}
        />
        {locked ? null : (
          <Col gap={8}>
            <T size={15} lh={20} w={700} color={c.soft}>
              Language
            </T>
            <Chips
              items={LANGUAGE_NAMES}
              value={[Math.max(0, LANGUAGES.indexOf(language as (typeof LANGUAGES)[number]))]}
              onPick={(picked) => {
                const next = LANGUAGES[picked[0] ?? 0] ?? 'english';
                setLanguage(next);
                void saveDetails(next);
              }}
            />
          </Col>
        )}
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          <Tag title={plural(exam.totalQuestions, 'question')} bg={c.blue} />
          <Tag title={`${mark(exam.totalMarks)} marks`} bg={c.green} />
          <Tag title={minutes(exam.durationMinutes)} bg={c.purple} />
        </Row>
        {!locked && left ? (
          <Button title={`Check ${plural(left, 'question')}`} bg={c.yellow} height={46} arrow onPress={() => go('reviewImport', { id: exam._id })} />
        ) : null}
        <Note bad text={error} />
        <T size={19} lh={24} w={800} heading>
          Sections
        </T>
        <DragList
          items={exam.sections}
          idOf={(s) => s._id}
          gap={14}
          off={locked}
          onOrder={(ids) => change(() => api.put(`/exams/${exam._id}/sections/order`, { ids }))}
          render={(s) => (
            <SectionCard
              exam={exam}
              section={s}
              open={openId === s._id}
              onToggle={() => setOpenId(openId === s._id ? null : s._id)}
              locked={locked}
              busy={busy}
              change={change}
            />
          )}
        />
        {locked ? null : adding ? (
          <Card lift={4} gap={10}>
            <Field label="Section name" value={name} onChangeText={setName} maxLength={120} autoFocus />
            <Row gap={10}>
              <Button title="Cancel" height={42} flex onPress={() => setAdding(false)} />
              <Button title="Add" icon="check" bg={c.green} height={42} flex off={busy || !name.trim()} onPress={addSection} />
            </Row>
          </Card>
        ) : (
          <Press
            row
            gap={12}
            onPress={() => setAdding(true)}
            style={{ paddingVertical: 12, paddingHorizontal: 16, borderRadius: 20, borderWidth: 2.5, borderColor: c.ink, borderStyle: 'dashed' }}
          >
            <Tile size={46}>
              <Icon name="plus" />
            </Tile>
            <T size={17} w={700}>
              Add a section
            </T>
          </Press>
        )}
      </Body>
    </>
  );
}

function SectionCard({
  exam,
  section,
  open,
  onToggle,
  locked,
  busy,
  change,
}: {
  exam: ExamForEditing;
  section: SectionName;
  open: boolean;
  onToggle: () => void;
  locked: boolean;
  busy: boolean;
  change: (work: () => Promise<unknown>) => Promise<boolean>;
}) {
  const questions = exam.questions.filter((q) => q.sectionId === section._id);
  const marks = questions.reduce((sum, q) => sum + q.marks, 0);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(section.title);
  const [sure, setSure] = useState(false);
  return (
    <Card lift={4} gap={12}>
      <Press row gap={12} onPress={onToggle}>
        <Col flex>
          <T size={17} w={700} lines={1}>
            {section.title}
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            {`${plural(questions.length, 'question')} · ${mark(marks)} marks`}
          </T>
        </Col>
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
          <Icon name="chevron" size={20} stroke={2.5} />
        </View>
      </Press>
      {open ? (
        <>
          {/* Numbers start again at 1 in every section. */}
          <DragList
            items={questions}
            idOf={(q) => q._id}
            off={locked}
            onOrder={(ids) => change(() => api.put(`/exams/${exam._id}/sections/${section._id}/questions/order`, { ids }))}
            render={(q, i) => (
              <QuestionRow number={i + 1} q={q} locked={locked} onPress={() => go(locked ? 'answerKey' : 'editQuestion', { id: exam._id, q: q._id })} />
            )}
          />
          {locked ? null : renaming ? (
            <>
              <Field label="Section name" value={name} onChangeText={setName} maxLength={120} autoFocus />
              <Row gap={10}>
                <Button title="Cancel" height={42} flex onPress={() => setRenaming(false)} />
                <Button
                  title="Save"
                  icon="check"
                  bg={c.green}
                  height={42}
                  flex
                  off={busy || !name.trim()}
                  onPress={async () => {
                    if (await change(() => api.patch(`/exams/${exam._id}/sections/${section._id}`, { title: name }))) setRenaming(false);
                  }}
                />
              </Row>
            </>
          ) : (
            <>
              <Button
                title="Add a question"
                icon="plus"
                bg={c.yellow}
                height={46}
                onPress={() => go('editQuestion', { id: exam._id, section: section._id })}
              />
              <Row gap={18} style={{ justifyContent: 'center' }}>
                <Link title="Rename" onPress={() => setRenaming(true)} />
                {exam.sections.length > 1 ? (
                  <Link
                    title={sure ? 'Tap again to delete' : 'Delete section'}
                    onPress={() => (sure ? void change(() => api.delete(`/exams/${exam._id}/sections/${section._id}`)) : setSure(true))}
                  />
                ) : null}
              </Row>
            </>
          )}
        </>
      ) : null}
    </Card>
  );
}

function QuestionRow({ number, q, locked, onPress }: { number: number; q: FullQuestion; locked: boolean; onPress: () => void }) {
  return (
    <Press row gap={10} onPress={onPress} style={{ alignItems: 'flex-start' }}>
      <Tile size={32} radius={10} bg={c.cream}>
        <T size={14} lh={18} w={800}>
          {number}
        </T>
      </Tile>
      <Col flex>
        <Words size={15} lh={20} w={600} lines={2}>
          {q.text || 'Picture'}
        </Words>
        <T size={13} lh={17} w={600} color={c.soft}>
          {[
            !locked || q.type === 'DESCRIPTIVE' ? TYPE_NAMES[TYPES.indexOf(q.type)] : q.cancelled ? 'Cancelled, full marks for everyone' : `Right answer ${answerText(q, q.correct)}`,
            `${mark(q.marks)} mark${q.marks === 1 ? '' : 's'}`,
          ].join(' · ')}
        </T>
      </Col>
      {locked ? <Icon name="pencil" size={18} stroke={2.5} /> : null}
    </Press>
  );
}
