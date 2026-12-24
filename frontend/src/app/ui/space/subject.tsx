import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import api from '@/services/api';
import { day, Empty, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { plural, when } from '@/ui/exams';
import type { StoredFile } from '@/ui/files';
import { Icon } from '@/ui/icons';
import { CheckLine, RadioCards } from '@/ui/inputs';
import { back, Body, Button, Card, Col, Field, Footer, go, Header, IconButton, Link, Press, Row, Screen, T, Tabs, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

type Person = { _id: string; displayName: string; avatar?: string };
type Member = { role: string; userId: Person };
type Subject = {
  _id: string;
  name: string;
  teacher: Person | null;
  mode?: 'core' | 'elective';
  students?: string[];
  attendanceDelegates?: string[];
  teaches?: boolean;
  canTakeAttendance?: boolean;
  enrolled?: boolean;
};
type ClassData = {
  _id: string;
  institutionId: string;
  name: string;
  teacher: Person | null;
  students: Person[];
  guestStudents?: Person[];
  subjects: Subject[];
  attendanceBy?: 'class' | 'subject';
  manages: boolean;
  attendance: boolean;
  admin: boolean;
};
type MaterialItem = {
  _id: string;
  kind: 'note' | 'lecture';
  title: string;
  text: string;
  subject: string;
  lectureGroup?: string;
  url: string;
  file: StoredFile | null;
  by: string;
  createdAt: string;
  canRemove: boolean;
};
type HomeworkItem = {
  _id: string;
  title: string;
  subject: string;
  dueAt: string;
  maxMarks: number;
  state?: 'todo' | 'missing' | 'submitted' | 'checked';
  late?: boolean;
  marks?: number | null;
  students?: number;
  handedIn?: number;
  toCheck?: number;
};

const STATE_TAG: Record<string, [string, string]> = {
  todo: ['To do', c.yellow],
  missing: ['Missing', c.coral],
  submitted: ['Handed in', c.blue],
  checked: ['Checked', c.green],
};

/** Subject hub: Lectures & Resources (grouped by Lecture 1, 2...), Homework with deadlines, Attendance, and gear-icon Subject settings. */
export default function SubjectScreen() {
  const { classId, subjectId } = useLocalSearchParams<{ classId?: string; subjectId?: string }>();
  const cls = useLoad<ClassData>(classId ? `/classes/${classId}` : null);
  const subject = cls.data?.subjects.find((s) => s._id === subjectId);
  const [tab, setTab] = useState(0); // 0 = Lectures & Resources, 1 = Homework
  const [mode, setMode] = useState<'view' | 'settings' | 'students' | 'delegates'>('view');
  const [studentsFrom, setStudentsFrom] = useState<'view' | 'settings'>('settings');

  // Properly handle Android hardware back button for sub-views inside Subject Hub.
  useEffect(() => {
    if (mode === 'view') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setMode((prev) => {
        if (prev === 'students') return studentsFrom;
        if (prev === 'delegates') return 'settings';
        return 'view';
      });
      return true;
    });
    return () => sub.remove();
  }, [mode, studentsFrom]);

  const materials = useLoad<{ items: MaterialItem[] }>(
    cls.data && subject ? `/materials?institutionId=${cls.data.institutionId}&classId=${cls.data._id}&subject=${encodeURIComponent(subject.name)}` : null,
  );
  const homework = useLoad<{ items: HomeworkItem[] }>(
    cls.data && subject ? `/homework?institutionId=${cls.data.institutionId}&classId=${cls.data._id}&subject=${encodeURIComponent(subject.name)}` : null,
  );

  if (!cls.data || !subject) {
    return (
      <Screen size="page">
        <Header title="Subject" />
        <Body>
          <Waiting error={classId ? (cls.error || (cls.data ? 'Subject not found.' : undefined)) : 'Open a subject from a class.'} retry={cls.reload} />
        </Body>
      </Screen>
    );
  }

  const teaches = !!subject.teaches || cls.data.manages;
  const isElective = subject.mode === 'elective';
  const allStudents = [...cls.data.students, ...(cls.data.guestStudents ?? [])].sort((a, b) =>
    a.displayName.localeCompare(b.displayName),
  );
  const enrolledCount = isElective ? (subject.students?.length ?? 0) : allStudents.length;

  if (mode === 'settings') {
    return (
      <SubjectSettings
        cls={cls.data}
        subject={subject}
        canEdit={cls.data.manages}
        canManageStudents={teaches}
        onStudents={() => {
          setStudentsFrom('settings');
          setMode('students');
        }}
        onDelegates={() => setMode('delegates')}
        done={async () => {
          setMode('view');
          await cls.reload();
        }}
        cancel={() => setMode('view')}
      />
    );
  }

  if (mode === 'delegates') {
    return (
      <DelegateRoster
        cls={cls.data}
        subject={subject}
        done={async () => {
          setMode('settings');
          await cls.reload();
        }}
        cancel={() => setMode('settings')}
      />
    );
  }

  if (mode === 'students') {
    return (
      <ElectiveRoster
        cls={cls.data}
        allStudents={allStudents}
        subject={subject}
        done={async () => {
          setMode(studentsFrom);
          await cls.reload();
        }}
        cancel={() => setMode(studentsFrom)}
      />
    );
  }

  const grouped = new Map<string, MaterialItem[]>();
  for (const item of materials.data?.items ?? []) {
    const key = item.lectureGroup?.trim() || 'General';
    grouped.set(key, [...(grouped.get(key) ?? []), item]);
  }
  const groupEntries = [...grouped.entries()].sort(([a], [b]) => (a === 'General' ? 1 : b === 'General' ? -1 : a.localeCompare(b, undefined, { numeric: true })));

  return (
    <Screen size="page">
      <Header
        title={subject.name}
        subtitle={[cls.data.name, subject.teacher?.displayName].filter(Boolean).join(' · ')}
        right={teaches ? <IconButton icon="gear" label="Subject settings" onPress={() => setMode('settings')} /> : undefined}
      />
      <Body gap={14}>
        <Row gap={8} style={{ flexWrap: 'wrap', alignItems: 'center' }}>
          <Tag title={isElective ? `Elective · ${plural(enrolledCount, 'student')}` : `Core · ${plural(enrolledCount, 'student')}`} bg={isElective ? c.purple : c.blue} />
          {teaches && isElective ? (
            <Link
              title="Manage students"
              onPress={() => {
                setStudentsFrom('view');
                setMode('students');
              }}
            />
          ) : null}
        </Row>

        {cls.data.attendanceBy === 'subject' && !!subject.canTakeAttendance ? (
          <Press onPress={() => go('attendanceSheet', { id: cls.data!._id, subject: subject._id })}>
            <Card lift={4} pad={[12, 14]} gap={12} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.yellow }}>
              <Tile size={42} bg={c.white}>
                <Icon name="check" size={20} />
              </Tile>
              <Col flex>
                <T size={16} w={800}>
                  Attendance
                </T>
                <T size={13} lh={17} w={600}>
                  {`Mark ${subject.name} attendance${teaches ? ' or export Excel' : ''}`}
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Card>
          </Press>
        ) : null}

        <Tabs key={tab} items={['Lectures & resources', 'Homework']} initial={tab} onChange={setTab} />

        {tab === 0 ? (
          <Col gap={14}>
            {teaches ? (
              <Row gap={10}>
                <Button
                  title="Add lecture"
                  icon="play"
                  bg={c.yellow}
                  flex
                  onPress={() => go('shareResource', { id: cls.data!.institutionId, classId: cls.data!._id, subject: subject.name, kind: 'lecture' })}
                />
                <Button
                  title="Add resource"
                  icon="clip"
                  bg={c.blue}
                  flex
                  onPress={() => go('shareResource', { id: cls.data!.institutionId, classId: cls.data!._id, subject: subject.name, kind: 'note' })}
                />
              </Row>
            ) : null}
            {!materials.data ? (
              <Waiting error={materials.error} retry={materials.reload} />
            ) : !groupEntries.length ? (
              <Empty
                icon="book"
                title="No lectures or resources yet"
                text={teaches ? 'Add Lecture 1, videos, notes, or files for this subject.' : 'Your teacher has not uploaded anything for this subject yet.'}
              />
            ) : (
              groupEntries.map(([group, items]) => (
                <Col key={group} gap={10}>
                  <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <T size={18} lh={24} w={800} heading>
                      {group}
                    </T>
                    {teaches && group !== 'General' ? (
                      <Link
                        title="+ Add here"
                        onPress={() =>
                          go('shareResource', {
                            id: cls.data!.institutionId,
                            classId: cls.data!._id,
                            subject: subject.name,
                            lectureGroup: group,
                          })
                        }
                      />
                    ) : null}
                  </Row>
                  <Grid min={340}>
                    {items.map((m) => (
                      <Press key={m._id} onPress={() => go('lecture', { id: m._id })}>
                        <Card lift={3} pad={[12, 14]} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Tile size={42} bg={m.kind === 'lecture' ? c.coral : c.blue}>
                            <Icon name={m.kind === 'lecture' ? 'play' : 'file'} size={20} />
                          </Tile>
                          <Col flex style={{ minWidth: 0 }}>
                            <T size={16} lh={21} w={700} lines={1}>
                              {m.title}
                            </T>
                            <T size={13} lh={17} w={600} color={c.soft} lines={1}>
                              {[m.kind === 'lecture' ? 'Video lecture' : 'Resource', m.by, day(m.createdAt)].filter(Boolean).join(' · ')}
                            </T>
                          </Col>
                          <Icon name="chevron" size={18} stroke={2.5} />
                        </Card>
                      </Press>
                    ))}
                  </Grid>
                </Col>
              ))
            )}
          </Col>
        ) : (
          <Col gap={14}>
            {teaches ? (
              <Button
                title="Give homework"
                icon="plus"
                bg={c.green}
                onPress={() => go('createHomework', { id: cls.data!.institutionId, classId: cls.data!._id, subject: subject.name })}
              />
            ) : null}
            {!homework.data ? (
              <Waiting error={homework.error} retry={homework.reload} />
            ) : !homework.data.items.length ? (
              <Empty
                icon="pencil"
                title="No homework yet"
                text={teaches ? 'Post homework with a deadline for students to submit.' : 'Nothing assigned for this subject yet.'}
              />
            ) : (
              <Grid min={340}>
                {homework.data.items.map((hw) => {
                  const tag = hw.state ? STATE_TAG[hw.state] : null;
                  return (
                    <Press key={hw._id} onPress={() => go('homework', { id: hw._id })}>
                      <Card lift={3} pad={[12, 14]} gap={8}>
                        <Row gap={10} style={{ alignItems: 'center' }}>
                          <T size={17} lh={22} w={800} style={{ flex: 1 }} lines={1}>
                            {hw.title}
                          </T>
                          {tag ? <Tag title={tag[0]} bg={tag[1]} /> : hw.toCheck ? <Tag title={`${hw.toCheck} to check`} bg={c.yellow} /> : null}
                        </Row>
                        <T size={14} lh={18} w={600} color={c.soft}>
                          {[`Due ${when(hw.dueAt)}`, hw.maxMarks ? `${hw.maxMarks} marks` : '', hw.handedIn !== undefined ? `${hw.handedIn}/${hw.students ?? 0} turned in` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </T>
                      </Card>
                    </Press>
                  );
                })}
              </Grid>
            )}
          </Col>
        )}
      </Body>
    </Screen>
  );
}

function SubjectSettings({
  cls,
  subject,
  canEdit,
  canManageStudents,
  onStudents,
  onDelegates,
  done,
  cancel,
}: {
  cls: ClassData;
  subject: Subject;
  canEdit: boolean;
  canManageStudents: boolean;
  onStudents: () => void;
  onDelegates: () => void;
  done: () => void;
  cancel: () => void;
}) {
  const initialMode: 'core' | 'elective' = subject.mode === 'elective' ? 'elective' : 'core';
  const [name, setName] = useState(subject.name);
  const [mode, setMode] = useState<'core' | 'elective'>(initialMode);
  const staff = useLoad<Member[]>(canEdit ? `/institutions/${cls.institutionId}/members` : null);
  const teachers = (staff.data ?? []).filter((m) => m.role !== 'Student');
  const initialTeacher = subject.teacher?._id ?? cls.teacher?._id ?? '';
  const [teacher, setTeacher] = useState<string>(initialTeacher);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, error, run } = useAction();

  const dirty = name.trim() !== subject.name || mode !== initialMode || teacher !== initialTeacher;

  const save = () =>
    run(async () => {
      await api.patch(`/classes/${cls._id}/subjects/${subject._id}`, {
        name: name.trim(),
        mode,
        ...(teacher ? { teacherId: teacher } : {}),
      });
      done();
    });

  return (
    <Screen size="page">
      <Header title="Subject settings" subtitle={`${subject.name} · ${cls.name}`} onBack={cancel} />
      <Body>
        {canEdit ? (
          <>
            <Field label="Subject name" value={name} onChangeText={setName} maxLength={60} />
            <Col gap={8}>
              <T size={14} lh={18} w={700}>
                Who takes this subject?
              </T>
              <RadioCards
                label="Subject type"
                initial={mode === 'elective' ? 1 : 0}
                onChange={(i) => setMode(i === 1 ? 'elective' : 'core')}
                items={[
                  { icon: 'people', title: 'Core (school style)', note: 'Every student in this class automatically gets it' },
                  { icon: 'target', title: 'Elective (college style)', note: 'Owner, teacher, or assigned person picks students' },
                ]}
              />
            </Col>
            {teachers.length > 1 ? (
              <Col gap={8}>
                <T size={14} lh={18} w={700}>
                  Assigned teacher
                </T>
                <RadioCards
                  label="Teacher"
                  initial={Math.max(
                    0,
                    teachers.findIndex((m) => m.userId._id === teacher),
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
          </>
        ) : null}

        {canManageStudents ? (
          <Col gap={10}>
            <Button
              title={mode === 'elective' ? `Manage students (${subject.students?.length ?? 0})` : 'Manage subject students'}
              icon="people"
              bg={c.blue}
              onPress={onStudents}
            />
            {cls.attendanceBy === 'subject' ? (
              <Button
                title="Attendance takers"
                icon="check"
                bg={c.yellow}
                onPress={onDelegates}
              />
            ) : null}
          </Col>
        ) : null}

        <Note bad text={error ?? staff.error ?? ''} />

        {canEdit ? (
          <Link title="Delete this subject" onPress={() => (busy ? undefined : setConfirmDelete(true))} style={{ alignSelf: 'center', marginTop: 8 }} />
        ) : null}
      </Body>
      {canEdit && dirty ? (
        <Footer>
          <Button title={busy ? 'Saving…' : 'Save'} dark iconRight="check" flex off={busy || !name.trim()} onPress={save} />
        </Footer>
      ) : null}
      <Confirm
        open={confirmDelete}
        title={`Delete ${subject.name}?`}
        text="This removes the subject from this class."
        yes={busy ? 'Deleting…' : 'Delete subject'}
        bad
        busy={busy}
        onYes={async () => {
          const ok = await run(() => api.delete(`/classes/${cls._id}/subjects/${subject._id}`));
          setConfirmDelete(false);
          if (ok) back();
        }}
        onNo={() => setConfirmDelete(false)}
      />
    </Screen>
  );
}

function DelegateRoster({ cls, subject, done, cancel }: { cls: ClassData; subject: Subject; done: () => void; cancel: () => void }) {
  const initialIds = (subject.attendanceDelegates ?? []).slice().sort().join(',');
  const [picked, setPicked] = useState<string[]>(subject.attendanceDelegates ?? []);
  const { busy, error, setError, run } = useAction();
  const dirty = [...picked].sort().join(',') !== initialIds;
  const eligible = subject.mode === 'elective'
    ? cls.students.filter((s) => (subject.students ?? []).includes(s._id))
    : cls.students;
  const save = () =>
    run(async () => {
      await api.put(`/classes/${cls._id}/subjects/${subject._id}/attendance-delegates`, { studentIds: picked });
      done();
    });
  return (
    <Screen size="page">
      <Header title="Attendance takers" subtitle={subject.name} onBack={cancel} />
      <Body gap={10}>
        {eligible.length === 0 ? (
          <Empty icon="people" title="No eligible students" text="Students with an account must be in this subject first." />
        ) : (
          <Card lift={4} gap={2}>
            {eligible.map((s) => {
              const on = picked.includes(s._id);
              return (
                <CheckLine
                  key={s._id}
                  title={s.displayName}
                  on={on}
                  onChange={(next) => {
                    if (next && !on && picked.length >= 2) {
                      setError('Only 2 students are allowed.');
                      return;
                    }
                    setError('');
                    setPicked(next ? [...picked, s._id] : picked.filter((x) => x !== s._id));
                  }}
                />
              );
            })}
          </Card>
        )}
        <Note bad text={error} />
      </Body>
      {dirty ? (
        <Footer>
          <Button title={busy ? 'Saving…' : 'Save'} dark iconRight="check" flex off={busy} onPress={save} />
        </Footer>
      ) : null}
    </Screen>
  );
}

function ElectiveRoster({ cls, allStudents, subject, done, cancel }: { cls: ClassData; allStudents: Person[]; subject: Subject; done: () => void; cancel: () => void }) {
  const initialIds = (subject.students ?? []).slice().sort().join(',');
  const [picked, setPicked] = useState<string[]>(subject.students ?? []);
  const { busy, error, run } = useAction();
  const dirty = [...picked].sort().join(',') !== initialIds;
  const save = () =>
    run(async () => {
      await api.put(`/classes/${cls._id}/subjects/${subject._id}/students`, { studentIds: picked });
      done();
    });
  return (
    <Screen size="page">
      <Header title="Subject students" subtitle={`${subject.name} · ${cls.name}`} onBack={cancel} />
      <Body gap={10}>
        {allStudents.length === 0 ? (
          <Empty icon="people" title="No students in this class" text="Add students to the class first." />
        ) : (
          <Card lift={4} gap={2}>
            {allStudents.map((s) => (
              <CheckLine
                key={s._id}
                title={s.displayName}
                on={picked.includes(s._id)}
                onChange={(on) => setPicked(on ? [...picked, s._id] : picked.filter((x) => x !== s._id))}
              />
            ))}
          </Card>
        )}
        <Note bad text={error} />
      </Body>
      {dirty ? (
        <Footer>
          <Button title={busy ? 'Saving…' : `Save · ${plural(picked.length, 'student')}`} dark iconRight="check" flex off={busy} onPress={save} />
        </Footer>
      ) : null}
    </Screen>
  );
}
