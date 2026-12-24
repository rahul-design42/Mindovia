import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { when } from '@/ui/exams';
import { FileRow, pickFile, type PickedFile, sendForm, type StoredFile } from '@/ui/files';
import { back, Body, Button, Card, Field, Footer, Header, Screen, T } from '@/ui/kit';
import type { TaughtClass } from '@/ui/space/library';
import { WhenPicker } from '@/ui/when';

import { ClassAndSubject } from './share-resource';

type Existing = {
  _id: string;
  title: string;
  instructions: string;
  subject: string;
  dueAt: string;
  maxMarks: number;
  file: StoredFile | null;
  class: { _id: string; name: string; subjects: string[] };
};

/** Design 40: give homework to a class, or change it. Params: id (institution) with optional classId, or homework (to change one). */
export default function CreateHomeworkScreen() {
  const { id, classId, subject, homework } = useLocalSearchParams<{ id?: string; classId?: string; subject?: string; homework?: string }>();
  const list = useLoad<{ classes: TaughtClass[] }>(!homework && id ? `/materials?institutionId=${id}` : null);
  const old = useLoad<Existing>(homework ? `/homework/${homework}` : null);
  const classes: TaughtClass[] | undefined = homework
    ? old.data && [{ _id: old.data.class._id, name: old.data.class.name, subjects: old.data.class.subjects, teaches: true }]
    : list.data?.classes.filter((k) => k.teaches);
  return (
    <Screen>
      <Header
        title={homework ? 'Change homework' : 'Give homework'}
        subtitle={classId && subject && !homework ? [subject, classes?.find((k) => k._id === classId)?.name].filter(Boolean).join(' · ') : undefined}
      />
      {!classes ? (
        <Body>
          <Waiting
            error={homework || id ? (old.error ?? list.error) : 'Open the homework of an institution.'}
            retry={() => {
              void old.reload();
              void list.reload();
            }}
          />
        </Body>
      ) : !classes.length ? (
        <Body>
          <Waiting error="You do not teach a class here." retry={list.reload} />
        </Body>
      ) : (
        <Form key={old.data?._id ?? 'new'} classes={classes} wanted={classId} wantedSubject={subject} old={old.data} />
      )}
    </Screen>
  );
}

function Form({ classes, wanted, wantedSubject, old }: { classes: TaughtClass[]; wanted?: string; wantedSubject?: string; old?: Existing }) {
  const [classId, setClassId] = useState(classes.some((k) => k._id === wanted) ? wanted! : classes[0]._id);
  const [subject, setSubject] = useState(old?.subject ?? wantedSubject ?? '');
  const [title, setTitle] = useState(old?.title ?? '');
  const [instructions, setInstructions] = useState(old?.instructions ?? '');
  const [due, setDue] = useState<Date | null>(old ? new Date(old.dueAt) : null);
  const [marks, setMarks] = useState(old?.maxMarks ? String(old.maxMarks) : '');
  const [file, setFile] = useState<PickedFile | null>(null);
  const [kept, setKept] = useState(old?.file ?? null);
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      const fields = { title, instructions, subject, dueAt: due!.toISOString(), maxMarks: marks };
      const files = file ? [{ field: 'file', file }] : [];
      if (old) await sendForm('patch', `/homework/${old._id}`, { ...fields, removeFile: old.file && !kept && !file ? 'true' : undefined }, files);
      else await sendForm('post', '/homework', { ...fields, classId }, files);
      back();
    });
  return (
    <>
      <Body>
        {!(wanted && wantedSubject && !old) ? (
          <ClassAndSubject
            classes={classes}
            classId={classId}
            subject={subject}
            onClass={(next) => {
              setClassId(next);
              setSubject('');
            }}
            onSubject={setSubject}
          />
        ) : null}
        <Field label="Title" value={title} onChangeText={setTitle} maxLength={150} />
        <Field
          label="What to do"
          value={instructions}
          onChangeText={setInstructions}
          maxLength={5000}
          multiline
          boxStyle={{ minHeight: 110, paddingVertical: 10 }}
        />
        <Card lift={4} gap={10}>
          <T size={17} w={800}>
            {due ? `Due ${when(due.toISOString())}` : 'Due'}
          </T>
          <WhenPicker value={due} onChange={setDue} label="Time to hand in" />
        </Card>
        <Field
          label="Marks"
          placeholder="None"
          value={marks}
          onChangeText={(v) => setMarks(v.replace(/[^0-9]/g, ''))}
          maxLength={4}
          keyboardType="number-pad"
        />
        {file ? (
          <FileRow file={file} onRemove={() => setFile(null)} />
        ) : kept ? (
          <FileRow file={kept} onRemove={() => setKept(null)} />
        ) : (
          <Button title="Attach a file" icon="clip" height={46} off={busy} onPress={() => run(async () => setFile(await pickFile()))} />
        )}
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button
          title={busy ? 'Saving…' : old ? 'Save' : 'Give homework'}
          dark
          iconRight="check"
          flex
          off={busy || !title.trim() || !due}
          onPress={save}
        />
      </Footer>
    </>
  );
}
