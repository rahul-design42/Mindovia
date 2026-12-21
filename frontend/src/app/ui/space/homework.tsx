import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, TINTS, useAction, useFresh, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { mark, when } from '@/ui/exams';
import { FileRow, pickFile, type PickedFile, sendForm, type StoredFile } from '@/ui/files';
import { back, Body, Button, Card, Col, Field, Footer, go, Header, IconButton, Press, Row, Screen, T } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { StateTag, type WorkState } from '@/ui/space/homework';
import { Heading } from '@/ui/space/shared';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

export type Submission = {
  text: string;
  files: StoredFile[];
  submittedAt: string;
  late: boolean;
  checked: { marks: number | null; remark: string; at: string } | null;
};
type Detail = {
  _id: string;
  title: string;
  instructions: string;
  subject: string;
  dueAt: string;
  maxMarks: number;
  file: StoredFile | null;
  class: { _id: string; name: string };
  by: string;
  teaches: boolean;
  /** For a student. */
  state?: WorkState;
  my?: Submission | null;
  /** For a teacher: everyone in the class. */
  students?: {
    _id: string;
    displayName: string;
    avatar?: string;
    state: WorkState;
    late: boolean;
    submittedAt: string | null;
    marks: number | null;
  }[];
};
const MOST_FILES = 3;

/** What was handed in: the answer and its files. */
export function Handed({ work }: { work: Submission }) {
  return (
    <>
      {work.text ? (
        <Card lift={4}>
          <T size={16} lh={24} w={600}>
            {work.text}
          </T>
        </Card>
      ) : null}
      {work.files.map((f) => (
        <FileRow key={f.url} file={f} />
      ))}
    </>
  );
}

/** Design 38: one homework. A student reads it and hands in; a teacher of the class sees who handed in. Params: id. */
export default function HomeworkScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, viewing, reload } = useLoad<Detail>(id ? `/homework/${id}` : null);
  useFresh(reload);
  const [removing, setRemoving] = useState(false);
  const { busy, error: problem, run } = useAction();
  const remove = async () => {
    const ok = await run(() => api.delete(`/homework/${id}`));
    setRemoving(false);
    if (ok) back();
  };
  const student = !!data && data.state !== undefined;
  return (
    <Screen>
      <Header
        title="Homework"
        subtitle={data ? [data.class.name, data.subject].filter(Boolean).join(' · ') : undefined}
        right={
          data && !viewing ? (
            <Row gap={8}>
              <IconButton icon="share" label="Share" onPress={() => go('shareTo', { kind: 'homework', id: data._id, title: data.title })} />
              {data.teaches ? (
                <>
              <IconButton icon="pencil" label="Change homework" onPress={() => go('createHomework', { homework: data._id })} />
              <IconButton icon="trash" label="Remove homework" onPress={() => setRemoving(true)} />
                </>
              ) : null}
            </Row>
          ) : undefined
        }
      />
      {!data ? (
        <Body>
          <Waiting error={id ? error : 'Open homework from an institution.'} retry={reload} />
        </Body>
      ) : (
        <>
          {student ? (
            <Mine key={data.my?.submittedAt ?? 'none'} hw={data} reload={reload}>
              <About hw={data} />
            </Mine>
          ) : (
            <Body>
              <About hw={data} />
              <Note bad text={problem} />
              <Heading title={`Class ${data.students?.length ?? 0}`} />
              <Grid rows min={300}>
                {data.students?.map((p, i) => {
                  const row = (
                    <Row gap={12}>
                      <Avatar uri={p.avatar} name={p.displayName} size={44} bg={TINTS[i % TINTS.length]} />
                      <Col flex>
                        <T size={17} w={700} lines={1}>
                          {p.displayName}
                        </T>
                        {p.submittedAt ? (
                          <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                            {when(p.submittedAt)}
                          </T>
                        ) : null}
                      </Col>
                      <StateTag state={p.state} late={p.late} marks={p.marks} maxMarks={data.maxMarks} />
                    </Row>
                  );
                  // Only work that was handed in can be opened, and only by a teacher of the class or a platform admin.
                  return p.submittedAt && (data.teaches || viewing) ? (
                    <Press key={p._id} onPress={() => go('checkHomework', { id: data._id, student: p._id })}>
                      {row}
                    </Press>
                  ) : (
                    <Col key={p._id}>{row}</Col>
                  );
                })}
              </Grid>
            </Body>
          )}
        </>
      )}
      <Confirm
        open={removing}
        title={`Remove ${data?.title ?? 'this homework'}?`}
        text="What students handed in is removed too."
        yes={busy ? 'Removing…' : 'Remove'}
        bad
        busy={busy}
        onYes={remove}
        onNo={() => setRemoving(false)}
      />
    </Screen>
  );
}

/** What the homework asks for. */
function About({ hw }: { hw: Detail }) {
  return (
    <>
      <Card bg={c.yellow} lift={5} gap={6}>
        <T size={21} lh={27} w={800} heading>
          {hw.title}
        </T>
        <T size={15} lh={20} w={700}>
          {[`Due ${when(hw.dueAt)}`, hw.maxMarks ? `${hw.maxMarks} marks` : '', hw.by].filter(Boolean).join(' · ')}
        </T>
      </Card>
      {hw.instructions ? (
        <Card lift={4}>
          <T size={16} lh={24} w={600}>
            {hw.instructions}
          </T>
        </Card>
      ) : null}
      {hw.file ? <FileRow file={hw.file} /> : null}
    </>
  );
}

/** A student's side: their answer, which they change until it is checked. */
function Mine({ hw, reload, children }: { hw: Detail; reload: () => Promise<void>; children: React.ReactNode }) {
  const my = hw.my ?? null;
  const [text, setText] = useState(my?.text ?? '');
  const [kept, setKept] = useState(my?.files ?? []);
  const [added, setAdded] = useState<PickedFile[]>([]);
  const { busy, error, run } = useAction();
  const changed = text.trim() !== (my?.text ?? '') || added.length > 0 || kept.length !== (my?.files.length ?? 0);
  const add = () =>
    run(async () => {
      const file = await pickFile();
      if (file) setAdded([...added, file]);
    });
  const handIn = () =>
    run(async () => {
      await sendForm(
        'put',
        `/homework/${hw._id}/submission`,
        { text, keep: kept.map((f) => f.url) },
        added.map((file) => ({ field: 'files', file })),
      );
      await reload();
    });
  const checked = my?.checked;
  return (
    <>
      <Body>
        {children}
        <Row gap={10} style={{ justifyContent: 'space-between' }}>
          <Heading title="Your work" />
          <StateTag state={hw.state!} late={my?.late} marks={checked?.marks} maxMarks={hw.maxMarks} />
        </Row>
        {checked && my ? (
          <>
            <Handed work={my} />
            {checked.remark ? (
              <Card bg={c.green} lift={4} gap={4}>
                <T size={14} lh={18} w={700}>
                  {checked.marks === null ? 'Teacher’s remark' : `${mark(checked.marks)} out of ${hw.maxMarks}`}
                </T>
                <T size={16} lh={23} w={600}>
                  {checked.remark}
                </T>
              </Card>
            ) : null}
          </>
        ) : (
          <>
            <Field
              label="Your answer"
              value={text}
              onChangeText={setText}
              maxLength={5000}
              multiline
              boxStyle={{ minHeight: 120, paddingVertical: 10 }}
            />
            {kept.map((f) => (
              <FileRow key={f.url} file={f} onRemove={() => setKept(kept.filter((x) => x.url !== f.url))} />
            ))}
            {added.map((f, i) => (
              <FileRow key={`${f.uri}-${i}`} file={f} onRemove={() => setAdded(added.filter((_, at) => at !== i))} />
            ))}
            {kept.length + added.length < MOST_FILES ? <Button title="Attach a file" icon="clip" height={46} off={busy} onPress={add} /> : null}
            <Note bad text={error} />
          </>
        )}
      </Body>
      {checked ? null : (
        <Footer>
          <Button
            title={busy ? 'Sending…' : my ? (changed ? 'Hand in again' : 'Handed in') : 'Hand in'}
            dark
            iconRight="check"
            flex
            off={busy || !changed || (!text.trim() && kept.length + added.length === 0)}
            onPress={handIn}
          />
        </Footer>
      )}
    </>
  );
}
