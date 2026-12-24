import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { FileRow, pickFile, type PickedFile, sendForm } from '@/ui/files';
import { back, Body, Button, Chips, Col, Field, Footer, Header, Screen, T, Tabs } from '@/ui/kit';
import type { TaughtClass } from '@/ui/space/library';

/** The class and, when it has subjects, the subject a note, lecture or homework is for. */
export function ClassAndSubject({
  classes,
  classId,
  subject,
  onClass,
  onSubject,
}: {
  classes: TaughtClass[];
  classId: string;
  subject: string;
  onClass: (id: string) => void;
  onSubject: (name: string) => void;
}) {
  const subjects = classes.find((k) => k._id === classId)?.subjects ?? [];
  return (
    <>
      {classes.length > 1 ? (
        <Col gap={6}>
          <T size={14} lh={18} w={700}>
            Class
          </T>
          <Chips items={classes.map((k) => k.name)} value={[classes.findIndex((k) => k._id === classId)]} onPick={([i]) => onClass(classes[i]._id)} />
        </Col>
      ) : null}
      {subjects.length ? (
        <Col gap={6}>
          <T size={14} lh={18} w={700}>
            Subject
          </T>
          <Chips
            items={['None', ...subjects]}
            value={[Math.max(0, subjects.indexOf(subject) + 1)]}
            onPick={([i]) => onSubject(i ? subjects[i - 1] : '')}
          />
        </Col>
      ) : null}
    </>
  );
}

/** Design 39: add a note or a lecture to a class's library. Params: id (institution), classId, subject, lectureGroup, kind. */
export default function ShareResourceScreen() {
  const { id, classId: wanted, subject: wantedSubject, lectureGroup: wantedGroup, kind: wantedKind } = useLocalSearchParams<{
    id?: string;
    classId?: string;
    subject?: string;
    lectureGroup?: string;
    kind?: string;
  }>();
  const { data, error, reload } = useLoad<{ classes: TaughtClass[] }>(id ? `/materials?institutionId=${id}` : null);
  const classes = data?.classes.filter((k) => k.teaches) ?? [];
  const [kind, setKind] = useState(wantedKind === 'lecture' ? 1 : 0);
  const [picked, setPicked] = useState('');
  const [subject, setSubject] = useState(wantedSubject ?? '');
  const [lectureGroup, setLectureGroup] = useState(wantedGroup ?? '');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<PickedFile | null>(null);
  const { busy, error: problem, run } = useAction();
  const classId = picked || (classes.some((k) => k._id === wanted) ? wanted! : (classes[0]?._id ?? ''));
  const lockedSubject = !!wanted && !!wantedSubject;
  const lockedClassName = classes.find((k) => k._id === classId)?.name ?? '';
  const lecture = kind === 1;
  const ready = !!title.trim() && !!classId && (lecture ? !!url.trim() : !!(text.trim() || url.trim() || file));
  const save = () =>
    run(async () => {
      const fields = { classId, kind: lecture ? 'lecture' : 'note', title, subject, lectureGroup: lectureGroup.trim(), url, text: lecture ? '' : text };
      await sendForm('post', '/materials', fields, file && !lecture ? [{ field: 'file', file }] : []);
      back();
    });
  return (
    <Screen>
      <Header
        title={lecture ? 'Add lecture' : 'Add resource'}
        subtitle={lockedSubject ? [wantedSubject, lockedClassName].filter(Boolean).join(' · ') : undefined}
      />
      <Body>
        {!data ? (
          <Waiting error={id ? error : 'Open the library of an institution.'} retry={reload} />
        ) : !classes.length ? (
          <Waiting error="You do not teach a class here." retry={reload} />
        ) : (
          <>
            {!wantedKind ? <Tabs key={kind} items={['Note', 'Lecture']} initial={kind} onChange={setKind} /> : null}
            {!lockedSubject ? (
              <ClassAndSubject
                classes={classes}
                classId={classId}
                subject={subject}
                onClass={(next) => {
                  setPicked(next);
                  setSubject('');
                }}
                onSubject={setSubject}
              />
            ) : null}
            <Field label="Lecture / chapter (optional)" placeholder="e.g. Lecture 1" value={lectureGroup} onChangeText={setLectureGroup} maxLength={80} />
            <Field label="Title" value={title} onChangeText={setTitle} maxLength={150} />
            {lecture ? (
              <Field
                label="Link to the video"
                placeholder="https://youtu.be/…"
                value={url}
                onChangeText={setUrl}
                maxLength={500}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
            ) : (
              <>
                <Field
                  label="Text"
                  value={text}
                  onChangeText={setText}
                  maxLength={5000}
                  multiline
                  boxStyle={{ minHeight: 110, paddingVertical: 10 }}
                />
                {file ? (
                  <FileRow file={file} onRemove={() => setFile(null)} />
                ) : (
                  <Button title="Attach a file" icon="clip" height={46} off={busy} onPress={() => run(async () => setFile(await pickFile()))} />
                )}
                <Field
                  label="Link"
                  placeholder="https://"
                  value={url}
                  onChangeText={setUrl}
                  maxLength={500}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
              </>
            )}
            <Note bad text={problem} />
          </>
        )}
      </Body>
      <Footer>
        <Button title={busy ? 'Adding…' : 'Add'} dark iconRight="check" flex off={busy || !ready} onPress={save} />
      </Footer>
    </Screen>
  );
}
