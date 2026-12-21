import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { plural } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { CheckLine, RadioCards } from '@/ui/inputs';
import { back, Body, Button, Card, Col, Field, Footer, go, Header, IconButton, Link, Press, Row, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid, useWide } from '@/ui/wide';
import { Avatar } from '@/ui/pictures';
import { Heading, Quiet } from '@/ui/space/shared';

type Person = { _id: string; displayName: string; avatar?: string };
type Subject = { _id: string; name: string; teacher: Person | null };
type ClassData = {
  _id: string;
  institutionId: string;
  name: string;
  section: string;
  teacher: Person | null;
  students: Person[];
  subjects: Subject[];
  joining: 'closed' | 'code' | 'open';
  /** Only for those who run the class. */
  classCode?: string;
  canLeave: boolean;
  manages: boolean;
  /** Whether the person sees the attendance of the class. */
  attendance: boolean;
  admin: boolean;
};
type Member = { role: string; userId: Person };
const WAYS = ['closed', 'code', 'open'] as const;

/** Design 35: a class. Its teacher or an admin names it, lists its subjects, chooses its students and, for an admin, its teacher. */
export default function ClassScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, viewing, reload } = useLoad<ClassData>(id ? `/classes/${id}` : null);
  // 'new' or a subject's id while a subject is being added or changed.
  const [mode, setMode] = useState<'view' | 'details' | 'students' | { subject: string }>('view');
  const view = () => setMode('view');
  const wide = useWide();
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const act = useAction();
  const newCode = () =>
    act.run(async () => {
      await api.post(`/classes/${id}/code`);
      setCopied(false);
      await reload();
    });
  const leave = async () => {
    const ok = await act.run(() => api.delete(`/classes/${id}/join`));
    setLeaving(false);
    if (ok) back();
  };
  return (
    <Screen size="page">
      {!data ? (
        <>
          <Header title="Class" />
          <Body>
            <Waiting error={id ? error : 'Open a class from your institution.'} retry={reload} />
          </Body>
        </>
      ) : mode === 'details' ? (
        <Details cls={data} done={() => reload().then(() => setMode('view'))} cancel={() => setMode('view')} />
      ) : mode === 'students' ? (
        <Roster cls={data} done={() => reload().then(() => setMode('view'))} cancel={() => setMode('view')} />
      ) : typeof mode === 'object' ? (
        <SubjectForm
          key={mode.subject}
          cls={data}
          subject={data.subjects.find((s) => s._id === mode.subject)}
          done={() => reload().then(view)}
          cancel={view}
        />
      ) : (
        <>
          <Header
            title={data.name}
            subtitle={[data.teacher?.displayName, data.section].filter(Boolean).join(' · ')}
            right={data.manages ? <IconButton icon="pencil" label="Edit class" onPress={() => setMode('details')} /> : undefined}
          />
          <Body>
            {(data.manages || viewing) && data.joining === 'code' ? (
              <Card bg={c.yellow} lift={5} gap={4}>
                <T size={14} lh={18} w={600}>
                  Class code
                </T>
                <Row gap={12}>
                  <T size={30} lh={36} w={800} style={{ flex: 1, minWidth: 0, letterSpacing: 3.5 }}>
                    {data.classCode}
                  </T>
                  <Button
                    title={copied ? 'Copied' : 'Copy'}
                    icon={copied ? 'check' : 'copy'}
                    height={40}
                    onPress={async () => {
                      await Clipboard.setStringAsync(data.classCode ?? '');
                      setCopied(true);
                    }}
                  />
                </Row>
                {viewing ? null : <Link title="Make a new code" onPress={newCode} style={{ alignSelf: 'flex-start' }} />}
              </Card>
            ) : null}
            <Note bad text={act.error} />
            <View style={wide ? { flexDirection: 'row', gap: 12 } : { gap: 14 }}>
              <Row gap={12} style={wide && { flex: 2 }}>
                {(
                  [
                    ['Library', 'book', c.yellow],
                    ['Homework', 'pencil', c.green],
                  ] as const
                ).map(([part, icon, bg]) => (
                  <Press key={part} style={{ flex: 1 }} onPress={() => go('spaceSection', { id: data.institutionId, part, classId: data._id })}>
                    <Card lift={4} pad={[12, 14]} gap={10} style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Tile size={40} bg={bg}>
                        <Icon name={icon} size={20} />
                      </Tile>
                      <T size={16} w={700}>
                        {part}
                      </T>
                    </Card>
                  </Press>
                ))}
              </Row>
              {data.attendance ? (
                <Press style={wide && { flex: 1 }} onPress={() => go('attendanceSheet', { id: data._id })}>
                  <Card lift={4} pad={[12, 14]} gap={10} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Tile size={40} bg={c.blue}>
                      <Icon name="check" size={20} />
                    </Tile>
                    <T size={16} w={700}>
                      Attendance
                    </T>
                  </Card>
                </Press>
              ) : null}
            </View>
            {data.subjects.length || data.manages ? (
              <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
                <Heading title={`Subjects ${data.subjects.length || ''}`.trim()} />
                {data.manages ? <Link title="Add" onPress={() => setMode({ subject: 'new' })} /> : null}
              </Row>
            ) : null}
            <Grid min={340}>
              {data.subjects.map((s, i) => {
                const row = (
                  <Card lift={3} pad={[10, 14]} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Tile size={42} bg={TINTS[i % TINTS.length]}>
                      <Icon name="book" size={20} />
                    </Tile>
                    <Col flex>
                      <T size={17} w={700} lines={1}>
                        {s.name}
                      </T>
                      <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                        {s.teacher?.displayName ?? ''}
                      </T>
                    </Col>
                    {data.manages ? <Icon name="chevron" size={20} stroke={2.5} /> : null}
                  </Card>
                );
                return data.manages ? (
                  <Press key={s._id} label={`Edit ${s.name}`} onPress={() => setMode({ subject: s._id })}>
                    {row}
                  </Press>
                ) : (
                  <Col key={s._id}>{row}</Col>
                );
              })}
            </Grid>
            <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
              <Heading title={`Students ${data.students.length}`} />
              {data.manages ? <Link title="Add or remove" onPress={() => setMode('students')} /> : null}
            </Row>
            {data.students.length === 0 ? <Quiet text="No students in this class yet." /> : null}
            <Grid rows min={300}>
              {data.students.map((s, i) => (
                <Row key={s._id} gap={12}>
                  <Avatar uri={s.avatar} name={s.displayName} size={44} bg={TINTS[i % TINTS.length]} />
                  <T size={17} w={700} lines={1} style={{ flex: 1 }}>
                    {s.displayName}
                  </T>
                </Row>
              ))}
            </Grid>
            {data.canLeave ? <Link title="Leave this class" onPress={() => setLeaving(true)} style={{ alignSelf: 'center', marginTop: 6 }} /> : null}
          </Body>
        </>
      )}
      <Confirm
        open={leaving}
        title={`Leave ${data?.name ?? 'this class'}?`}
        yes={act.busy ? 'Leaving…' : 'Leave'}
        bad
        busy={act.busy}
        onYes={leave}
        onNo={() => setLeaving(false)}
      />
    </Screen>
  );
}

function Details({ cls, done, cancel }: { cls: ClassData; done: () => void; cancel: () => void }) {
  const [name, setName] = useState(cls.name);
  const [section, setSection] = useState(cls.section);
  const [joining, setJoining] = useState(cls.joining);
  const staff = useLoad<Member[]>(cls.admin ? `/institutions/${cls.institutionId}/members` : null);
  const teachers = staff.data?.filter((m) => m.role !== 'Student') ?? [];
  const [teacher, setTeacher] = useState<string>();
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      await api.patch(`/classes/${cls._id}`, { name, section, joining, ...(teacher && teacher !== cls.teacher?._id ? { teacherId: teacher } : {}) });
      done();
    });
  const remove = () =>
    run(async () => {
      await api.delete(`/classes/${cls._id}`);
      back();
    });
  return (
    <>
      <Header title="Edit class" onBack={cancel} />
      <Body>
        <Field label="Class name" value={name} onChangeText={setName} maxLength={80} />
        <Field
          label="When it meets, if fixed"
          value={section}
          onChangeText={setSection}
          maxLength={80}
          placeholder="For example: Mon Wed Fri, 10 am"
        />
        <Col gap={8}>
          <T size={14} lh={18} w={700}>
            How students get in
          </T>
          <RadioCards
            label="How students get in"
            initial={WAYS.indexOf(cls.joining)}
            onChange={(i) => setJoining(WAYS[i])}
            items={[
              { icon: 'lock', title: 'You add them', note: 'Nobody joins by themselves' },
              { icon: 'key', title: 'With the class code', note: 'Also for students new to the institution' },
              { icon: 'people', title: 'Any student here', note: 'They join with one tap' },
            ]}
          />
        </Col>
        {cls.admin && teachers.length > 1 ? (
          <Col gap={8}>
            <T size={14} lh={18} w={700}>
              Teacher
            </T>
            <RadioCards
              label="Teacher"
              initial={Math.max(
                0,
                teachers.findIndex((m) => m.userId._id === cls.teacher?._id),
              )}
              onChange={(i) => setTeacher(teachers[i].userId._id)}
              items={teachers.map((m) => ({
                icon: 'person' as const,
                title: m.userId.displayName,
                note: m.role === 'Institution Admin' ? 'Admin' : m.role,
              }))}
            />
          </Col>
        ) : null}
        <Note bad text={error ?? staff.error ?? ''} />
        <Link
          title={sure ? 'Tap again to delete the class' : 'Delete this class'}
          onPress={() => (busy ? undefined : sure ? void remove() : setSure(true))}
          style={{ alignSelf: 'center' }}
        />
      </Body>
      <Footer>
        <Button title={busy ? 'Saving…' : 'Save'} dark iconRight="check" flex off={busy || !name.trim()} onPress={save} />
      </Footer>
    </>
  );
}

/** Adds a subject, or changes or removes one. Any teacher of the institution can be given it. */
function SubjectForm({ cls, subject, done, cancel }: { cls: ClassData; subject?: Subject; done: () => void; cancel: () => void }) {
  const [name, setName] = useState(subject?.name ?? '');
  const staff = useLoad<Member[]>(`/institutions/${cls.institutionId}/members`);
  const teachers = staff.data?.filter((m) => m.role !== 'Student') ?? [];
  const now = subject?.teacher?._id ?? cls.teacher?._id;
  const [teacher, setTeacher] = useState<string>();
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      const body = { name, teacherId: teacher ?? now };
      if (subject) await api.patch(`/classes/${cls._id}/subjects/${subject._id}`, body);
      else await api.post(`/classes/${cls._id}/subjects`, body);
      done();
    });
  return (
    <>
      <Header
        title={subject ? 'Edit subject' : 'New subject'}
        subtitle={cls.name}
        onBack={cancel}
        right={subject ? <IconButton icon="trash" label="Remove subject" onPress={() => setSure(true)} /> : undefined}
      />
      <Body>
        <Field label="Subject" value={name} onChangeText={setName} maxLength={60} autoFocus={!subject} />
        {teachers.length > 1 ? (
          <Col gap={8}>
            <T size={14} lh={18} w={700}>
              Teacher
            </T>
            <RadioCards
              label="Teacher"
              initial={Math.max(
                0,
                teachers.findIndex((m) => m.userId._id === now),
              )}
              onChange={(i) => setTeacher(teachers[i].userId._id)}
              items={teachers.map((m) => ({
                icon: 'person' as const,
                title: m.userId.displayName,
                note: m.role === 'Institution Admin' ? 'Admin' : m.role,
              }))}
            />
          </Col>
        ) : null}
        <Note bad text={error ?? staff.error ?? ''} />
      </Body>
      <Footer>
        <Button title={busy ? 'Saving…' : 'Save'} dark iconRight="check" flex off={busy || !name.trim()} onPress={save} />
      </Footer>
      <Confirm
        open={sure}
        title={`Remove ${subject?.name ?? 'this subject'}?`}
        yes={busy ? 'Removing…' : 'Remove'}
        bad
        busy={busy}
        onYes={async () => {
          const ok = await run(() => api.delete(`/classes/${cls._id}/subjects/${subject!._id}`));
          setSure(false);
          if (ok) done();
        }}
        onNo={() => setSure(false)}
      />
    </>
  );
}

function Roster({ cls, done, cancel }: { cls: ClassData; done: () => void; cancel: () => void }) {
  const members = useLoad<Member[]>(`/institutions/${cls.institutionId}/members`);
  const [picked, setPicked] = useState<string[]>(cls.students.map((s) => s._id));
  const { busy, error, run } = useAction();
  const students = (members.data ?? []).filter((m) => m.role === 'Student').sort((a, b) => a.userId.displayName.localeCompare(b.userId.displayName));
  const save = () =>
    run(async () => {
      await api.put(`/classes/${cls._id}/students`, { studentIds: picked });
      done();
    });
  return (
    <>
      <Header title="Students" subtitle={cls.name} onBack={cancel} />
      <Body gap={6}>
        {!members.data ? <Waiting error={members.error} retry={members.reload} /> : null}
        {members.data && students.length === 0 ? <Quiet text="The institution has no students yet. They join with the student code." /> : null}
        {students.length ? (
          <Card lift={4} gap={2}>
            {students.map((m) => (
              <CheckLine
                key={m.userId._id}
                title={m.userId.displayName}
                on={picked.includes(m.userId._id)}
                onChange={(on) => setPicked(on ? [...picked, m.userId._id] : picked.filter((x) => x !== m.userId._id))}
              />
            ))}
          </Card>
        ) : null}
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button
          title={busy ? 'Saving…' : `Save · ${plural(picked.length, 'student')}`}
          dark
          iconRight="check"
          flex
          off={busy || !members.data}
          onPress={save}
        />
      </Footer>
    </>
  );
}
