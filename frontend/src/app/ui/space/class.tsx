import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { plural } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { CheckLine, RadioCards } from '@/ui/inputs';
import { back, Body, Button, Card, Col, Field, Footer, go, Header, IconButton, Link, Press, Row, Screen, T, Tile } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { Heading, Quiet } from '@/ui/space/shared';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

type Person = { _id: string; displayName: string; avatar?: string };
type Subject = { _id: string; name: string; teacher: Person | null; mode?: 'core' | 'elective'; students?: string[] };
type ClassData = {
  _id: string;
  institutionId: string;
  name: string;
  section: string;
  teacher: Person | null;
  students: Person[];
  subjects: Subject[];
  joining: 'closed' | 'code' | 'open';
  attendanceBy?: 'class' | 'subject';
  classCode?: string;
  canLeave: boolean;
  manages: boolean;
  attendance: boolean;
  admin: boolean;
};
type Member = { role: string; userId: Person };
const WAYS = ['closed', 'code', 'open'] as const;
const ATTENDANCE_MODES = ['class', 'subject'] as const;

/** A class: its subjects (tapping enters Subject Hub), its students, and gear-icon Class settings. */
export default function ClassScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<ClassData>(id ? `/classes/${id}` : null);
  const [mode, setMode] = useState<'view' | 'settings' | 'students' | 'new-subject'>('view');
  const [leaving, setLeaving] = useState(false);
  const [codeToast, setCodeToast] = useState('');
  const act = useAction();

  // Properly handle Android hardware back button for sub-views inside the class screen.
  useEffect(() => {
    if (mode === 'view') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setMode('view');
      return true;
    });
    return () => sub.remove();
  }, [mode]);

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
      ) : mode === 'settings' ? (
        <Settings
          cls={data}
          done={async (copiedCode) => {
            await reload();
            setMode('view');
            if (copiedCode) {
              setCodeToast(`Class code ${copiedCode} copied to clipboard.`);
              setTimeout(() => setCodeToast(''), 4000);
            }
          }}
          cancel={() => setMode('view')}
        />
      ) : mode === 'students' ? (
        <Roster cls={data} done={() => reload().then(() => setMode('view'))} cancel={() => setMode('view')} />
      ) : mode === 'new-subject' ? (
        <NewSubjectForm cls={data} done={() => reload().then(() => setMode('view'))} cancel={() => setMode('view')} />
      ) : (
        <>
          <Header
            title={data.name}
            subtitle={[data.teacher?.displayName, data.section].filter(Boolean).join(' · ')}
            right={data.manages ? <IconButton icon="gear" label="Class settings" onPress={() => setMode('settings')} /> : undefined}
          />
          <Body>
            {codeToast ? <Note icon="check" text={codeToast} /> : null}
            <Note bad text={act.error} />

            {data.attendance && data.attendanceBy !== 'subject' ? (
              <Press onPress={() => go('attendanceSheet', { id: data._id })}>
                <Card lift={4} pad={[12, 14]} gap={12} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.yellow }}>
                  <Tile size={42} bg={c.white}>
                    <Icon name="check" size={20} />
                  </Tile>
                  <Col flex>
                    <T size={16} w={800}>
                      Attendance
                    </T>
                    <T size={13} lh={17} w={600}>
                      Mark complete class attendance or export Excel
                    </T>
                  </Col>
                  <Icon name="chevron" size={20} stroke={2.5} />
                </Card>
              </Press>
            ) : null}

            {data.subjects.length || data.manages ? (
              <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
                <Heading title={`Subjects ${data.subjects.length || ''}`.trim()} />
                {data.manages ? <Link title="Add" onPress={() => setMode('new-subject')} /> : null}
              </Row>
            ) : null}
            <Grid min={340}>
              {data.subjects.map((s, i) => (
                <Press key={s._id} label={`Open ${s.name}`} onPress={() => go('subjectDetail', { classId: data._id, subjectId: s._id })}>
                  <Card lift={3} pad={[12, 14]} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Tile size={42} bg={TINTS[i % TINTS.length]}>
                      <Icon name="book" size={20} />
                    </Tile>
                    <Col flex>
                      <T size={17} w={700} lines={1}>
                        {s.name}
                      </T>
                      <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                        {[s.teacher?.displayName ?? '', s.mode === 'elective' ? `Elective (${s.students?.length ?? 0})` : ''].filter(Boolean).join(' · ')}
                      </T>
                    </Col>
                    <Icon name="chevron" size={20} stroke={2.5} />
                  </Card>
                </Press>
              ))}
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

function Settings({ cls, done, cancel }: { cls: ClassData; done: (copiedCode?: string) => void; cancel: () => void }) {
  const initialAtt = cls.attendanceBy === 'subject' ? 'subject' : 'class';
  const [name, setName] = useState(cls.name);
  const [section, setSection] = useState(cls.section);
  const [joining, setJoining] = useState(cls.joining);
  const [attendanceBy, setAttendanceBy] = useState<'class' | 'subject'>(initialAtt);
  const [code, setCode] = useState(cls.classCode ?? '');
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, error, run } = useAction();

  const dirty =
    name.trim() !== cls.name ||
    section.trim() !== (cls.section ?? '') ||
    joining !== cls.joining ||
    attendanceBy !== initialAtt;

  const save = () =>
    run(async () => {
      const res = await api.patch(`/classes/${cls._id}`, {
        name: name.trim(),
        section: section.trim(),
        joining,
        attendanceBy,
      });
      const latestCode: string = res.data?.data?.classCode ?? code;
      if (joining === 'code' && cls.joining !== 'code' && latestCode) {
        await Clipboard.setStringAsync(latestCode);
        done(latestCode);
      } else {
        done();
      }
    });

  const newCode = () =>
    run(async () => {
      const res = await api.post(`/classes/${cls._id}/code`);
      setCode(res.data?.data?.classCode ?? '');
      setCopied(false);
    });

  const remove = () =>
    run(async () => {
      await api.delete(`/classes/${cls._id}`);
      setConfirmDelete(false);
      back();
    });

  return (
    <>
      <Header title="Class settings" subtitle={cls.name} onBack={cancel} />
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
            Attendance
          </T>
          <RadioCards
            label="Attendance mode"
            initial={ATTENDANCE_MODES.indexOf(attendanceBy)}
            onChange={(i) => setAttendanceBy(ATTENDANCE_MODES[i])}
            items={[
              { icon: 'people', title: 'Complete class', note: 'One attendance sheet for the entire class' },
              { icon: 'book', title: 'Per subject', note: 'Each subject maintains its own attendance' },
            ]}
          />
        </Col>

        <Col gap={8}>
          <T size={14} lh={18} w={700}>
            How students get in
          </T>
          <RadioCards
            label="How students get in"
            initial={WAYS.indexOf(joining)}
            onChange={(i) => setJoining(WAYS[i])}
            items={[
              { icon: 'lock', title: 'You add them', note: 'Nobody joins by themselves' },
              { icon: 'key', title: 'With the class code', note: 'Code is copied automatically when you save' },
              { icon: 'people', title: 'Any student here', note: 'They join with one tap' },
            ]}
          />
        </Col>

        {joining === 'code' && code ? (
          <Card bg={c.yellow} lift={5} gap={4}>
            <T size={14} lh={18} w={600}>
              Class code (only visible here)
            </T>
            <Row gap={12}>
              <T size={28} lh={34} w={800} style={{ flex: 1, minWidth: 0, letterSpacing: 3.5 }}>
                {code}
              </T>
              <Button
                title={copied ? 'Copied' : 'Copy'}
                icon={copied ? 'check' : 'copy'}
                height={40}
                onPress={async () => {
                  await Clipboard.setStringAsync(code);
                  setCopied(true);
                }}
              />
            </Row>
            <Link title="Make a new code" onPress={newCode} style={{ alignSelf: 'flex-start' }} />
          </Card>
        ) : null}

        <Note bad text={error} />
        <Link title="Delete this class" onPress={() => (busy ? undefined : setConfirmDelete(true))} style={{ alignSelf: 'center', marginTop: 8 }} />
      </Body>
      {dirty ? (
        <Footer>
          <Button title={busy ? 'Saving…' : 'Save'} dark iconRight="check" flex off={busy || !name.trim()} onPress={save} />
        </Footer>
      ) : null}
      <Confirm
        open={confirmDelete}
        title={`Delete ${cls.name}?`}
        text="This deletes the class along with all its subjects, library, homework, and attendance records."
        yes={busy ? 'Deleting…' : 'Delete class'}
        bad
        busy={busy}
        onYes={remove}
        onNo={() => setConfirmDelete(false)}
      />
    </>
  );
}

function NewSubjectForm({ cls, done, cancel }: { cls: ClassData; done: () => void; cancel: () => void }) {
  const [name, setName] = useState('');
  const [mode, setMode] = useState<'core' | 'elective'>('core');
  const staff = useLoad<Member[]>(`/institutions/${cls.institutionId}/members`);
  const teachers = staff.data?.filter((m) => m.role !== 'Student') ?? [];
  const [teacher, setTeacher] = useState<string>(cls.teacher?._id ?? '');
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      await api.post(`/classes/${cls._id}/subjects`, { name: name.trim(), teacherId: teacher || cls.teacher?._id, mode });
      done();
    });
  return (
    <>
      <Header title="New subject" subtitle={cls.name} onBack={cancel} />
      <Body>
        <Field label="Subject" value={name} onChangeText={setName} maxLength={60} autoFocus />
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
              { icon: 'target', title: 'Elective (college style)', note: 'Assign specific students inside the subject page' },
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
        <Note bad text={error ?? staff.error ?? ''} />
      </Body>
      {name.trim() ? (
        <Footer>
          <Button title={busy ? 'Saving…' : 'Create subject'} dark iconRight="check" flex off={busy} onPress={save} />
        </Footer>
      ) : null}
    </>
  );
}

function Roster({ cls, done, cancel }: { cls: ClassData; done: () => void; cancel: () => void }) {
  const members = useLoad<Member[]>(`/institutions/${cls.institutionId}/members`);
  const initialIds = cls.students.map((s) => s._id).sort().join(',');
  const [picked, setPicked] = useState<string[]>(cls.students.map((s) => s._id));
  const { busy, error, run } = useAction();
  const dirty = [...picked].sort().join(',') !== initialIds;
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
      {dirty ? (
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
      ) : null}
    </>
  );
}
