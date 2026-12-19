import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { plural } from '@/ui/exams';
import { CheckLine, RadioCards } from '@/ui/inputs';
import { back, Body, Button, Card, Col, Field, Footer, Header, IconButton, Link, Row, Screen, T } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { Heading, Quiet } from '@/ui/space/shared';

type Person = { _id: string; displayName: string; avatar?: string };
type ClassData = {
  _id: string;
  institutionId: string;
  name: string;
  section: string;
  teacher: Person | null;
  students: Person[];
  manages: boolean;
  admin: boolean;
};
type Member = { role: string; userId: Person };

/** Design 35: a class. Its teacher or an admin names it, chooses its students and, for an admin, its teacher. */
export default function ClassScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<ClassData>(id ? `/classes/${id}` : null);
  const [mode, setMode] = useState<'view' | 'details' | 'students'>('view');
  return (
    <Screen>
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
      ) : (
        <>
          <Header
            title={data.name}
            subtitle={[data.teacher?.displayName, data.section].filter(Boolean).join(' · ')}
            right={data.manages ? <IconButton icon="pencil" label="Edit class" onPress={() => setMode('details')} /> : undefined}
          />
          <Body>
            <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
              <Heading title={`Students ${data.students.length}`} />
              {data.manages ? <Link title="Add or remove" onPress={() => setMode('students')} /> : null}
            </Row>
            {data.students.length === 0 ? <Quiet text="No students in this class yet." /> : null}
            {data.students.map((s, i) => (
              <Row key={s._id} gap={12}>
                <Avatar uri={s.avatar} name={s.displayName} size={44} bg={TINTS[i % TINTS.length]} />
                <T size={17} w={700} lines={1} style={{ flex: 1 }}>
                  {s.displayName}
                </T>
              </Row>
            ))}
          </Body>
        </>
      )}
    </Screen>
  );
}

function Details({ cls, done, cancel }: { cls: ClassData; done: () => void; cancel: () => void }) {
  const [name, setName] = useState(cls.name);
  const [section, setSection] = useState(cls.section);
  const staff = useLoad<Member[]>(cls.admin ? `/institutions/${cls.institutionId}/members` : null);
  const teachers = staff.data?.filter((m) => m.role !== 'Student') ?? [];
  const [teacher, setTeacher] = useState<string>();
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      await api.patch(`/classes/${cls._id}`, { name, section, ...(teacher && teacher !== cls.teacher?._id ? { teacherId: teacher } : {}) });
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
