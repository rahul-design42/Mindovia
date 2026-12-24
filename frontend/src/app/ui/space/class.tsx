import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { plural } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { CheckLine, RadioCards } from '@/ui/inputs';
import { back, Body, Button, Card, Col, Field, Footer, go, Header, IconButton, Link, Press, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { Heading, Quiet } from '@/ui/space/shared';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

type Person = { _id: string; displayName: string; avatar?: string; guest?: boolean };
type Subject = { _id: string; name: string; teacher: Person | null; mode?: 'core' | 'elective'; students?: string[] };
type TimetableDay = {
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';
  holiday: boolean;
  cells: string[];
};
type TimetableMerge = { row: number; col: number; rowSpan: number; colSpan: number };
type TimetableData = {
  periods: string[];
  days: TimetableDay[];
  merges?: TimetableMerge[];
  colors?: Record<string, string>;
};
type ClassData = {
  _id: string;
  institutionId: string;
  name: string;
  section: string;
  teacher: Person | null;
  students: Person[];
  guestStudents?: Person[];
  subjects: Subject[];
  joining: 'closed' | 'code' | 'open';
  attendanceBy?: 'class' | 'subject';
  timetable?: TimetableData;
  classCode?: string;
  canLeave: boolean;
  manages: boolean;
  attendance: boolean;
  admin: boolean;
};
type Member = { role: string; userId: Person };
const WAYS = ['closed', 'code', 'open'] as const;

/** A class: its subjects (tapping enters Subject Hub), its students, and gear-icon Class settings. */
export default function ClassScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<ClassData>(id ? `/classes/${id}` : null);
  const [mode, setMode] = useState<'view' | 'settings' | 'students' | 'roster' | 'new-subject' | 'timetable'>('view');
  const [leaving, setLeaving] = useState(false);
  const [codeToast, setCodeToast] = useState('');
  const act = useAction();

  // Properly handle Android hardware back button for sub-views inside the class screen.
  useEffect(() => {
    if (mode === 'view') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setMode((prev) => (prev === 'roster' ? 'students' : 'view'));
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
        <StudentsScreen
          cls={data}
          onAddExisting={() => setMode('roster')}
          reload={reload}
          cancel={() => setMode('view')}
        />
      ) : mode === 'roster' ? (
        <Roster cls={data} done={() => reload().then(() => setMode('students'))} cancel={() => setMode('students')} />
      ) : mode === 'new-subject' ? (
        <NewSubjectForm cls={data} done={() => reload().then(() => setMode('view'))} cancel={() => setMode('view')} />
      ) : mode === 'timetable' ? (
        <TimetableScreen cls={data} onSaved={() => void reload()} cancel={() => setMode('view')} />
      ) : (
        <>
          <Header
            title={data.name}
            subtitle={[data.teacher?.displayName, data.section].filter(Boolean).join(' · ')}
            right={
              <Row gap={8}>
                <IconButton icon="calendar" label="Timetable" onPress={() => setMode('timetable')} />
                {data.manages ? <IconButton icon="gear" label="Class settings" onPress={() => setMode('settings')} /> : null}
              </Row>
            }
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

            <Row gap={10} style={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <Press onPress={() => setMode('students')} style={{ alignSelf: 'flex-start' }}>
                <Card lift={3} pad={[8, 12]} gap={8} radius={14} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.blue }}>
                  <Tile size={30} radius={9} bg={c.white}>
                    <Icon name="people" size={16} />
                  </Tile>
                  <T size={15} lh={19} w={800}>
                    {`Students (${data.students.length + (data.guestStudents?.length ?? 0)})`}
                  </T>
                  <Icon name="chevron" size={16} stroke={2.5} />
                </Card>
              </Press>
            </Row>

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
  const attendanceMode = cls.attendanceBy === 'subject' ? 'subject' : 'class';
  const [name, setName] = useState(cls.name);
  const [section, setSection] = useState(cls.section);
  const [joining, setJoining] = useState(cls.joining);
  const [code, setCode] = useState(cls.classCode ?? '');
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, error, run } = useAction();

  const dirty =
    name.trim() !== cls.name ||
    section.trim() !== (cls.section ?? '') ||
    joining !== cls.joining;

  const save = () =>
    run(async () => {
      const res = await api.patch(`/classes/${cls._id}`, {
        name: name.trim(),
        section: section.trim(),
        joining,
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

        <Row gap={8} style={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <T size={14} lh={18} w={700} color={c.soft}>
            Attendance
          </T>
          <Tag
            title={attendanceMode === 'subject' ? 'Per subject' : 'Complete class'}
            bg={attendanceMode === 'subject' ? c.blue : c.yellow}
          />
        </Row>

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

function StudentsScreen({
  cls,
  onAddExisting,
  reload,
  cancel,
}: {
  cls: ClassData;
  onAddExisting: () => void;
  reload: () => Promise<void>;
  cancel: () => void;
}) {
  const [guestName, setGuestName] = useState('');
  const [removing, setRemoving] = useState<Person | null>(null);
  const addAct = useAction();
  const removeAct = useAction();

  const allStudents: Person[] = [
    ...cls.students.map((s) => ({ ...s, guest: false })),
    ...(cls.guestStudents ?? []).map((g) => ({ ...g, guest: true })),
  ].sort((a, b) => a.displayName.localeCompare(b.displayName));

  const addGuest = () =>
    addAct.run(async () => {
      await api.post(`/classes/${cls._id}/guest-students`, { name: guestName.trim() });
      setGuestName('');
      await reload();
    });

  const confirmRemove = () =>
    removeAct.run(async () => {
      if (!removing) return;
      if (removing.guest) {
        await api.delete(`/classes/${cls._id}/guest-students/${removing._id}`);
      } else {
        const nextIds = cls.students.filter((s) => s._id !== removing._id).map((s) => s._id);
        await api.put(`/classes/${cls._id}/students`, { studentIds: nextIds });
      }
      setRemoving(null);
      await reload();
    });

  return (
    <>
      <Header title="Students" subtitle={`${cls.name} · ${plural(allStudents.length, 'student')}`} onBack={cancel} />
      <Body gap={14}>
        {cls.manages ? (
          <Card lift={4} gap={10}>
            <T size={15} lh={20} w={800}>
              Add student by name (no account needed)
            </T>
            <Row gap={10} style={{ alignItems: 'center' }}>
              <Field
                placeholder="Enter student name"
                value={guestName}
                onChangeText={setGuestName}
                maxLength={80}
                style={{ flex: 1 }}
              />
              <Button
                title={addAct.busy ? 'Adding…' : 'Add'}
                icon="plus"
                bg={c.green}
                height={46}
                padX={14}
                off={addAct.busy || !guestName.trim()}
                onPress={addGuest}
              />
            </Row>
            <Link title="Add or remove institution members" onPress={onAddExisting} style={{ alignSelf: 'flex-start' }} />
          </Card>
        ) : null}

        <Note bad text={addAct.error || removeAct.error} />

        {cls.manages && allStudents.length ? (
          <T size={13} lh={18} w={600} color={c.soft}>
            Long-press any student to remove them from this class.
          </T>
        ) : null}

        {allStudents.length === 0 ? (
          <Quiet text="No students in this class yet." />
        ) : (
          <Grid rows min={320} gap={10}>
            {allStudents.map((s, i) => (
              <Press
                key={`${s.guest ? 'g' : 'u'}-${s._id}`}
                row
                gap={12}
                disabled={!cls.manages || removeAct.busy}
                onLongPress={() => setRemoving(s)}
                style={{ paddingVertical: 6, paddingHorizontal: 4, borderRadius: 14 }}
              >
                <Avatar uri={s.avatar} name={s.displayName} size={44} bg={TINTS[i % TINTS.length]} />
                <Col flex>
                  <T size={17} w={700} lines={1}>
                    {s.displayName}
                  </T>
                  {s.guest ? <Tag title="No profile" bg={c.yellow} /> : null}
                </Col>
              </Press>
            ))}
          </Grid>
        )}
      </Body>
      <Confirm
        open={!!removing}
        title={`Remove ${removing?.displayName ?? 'student'}?`}
        text="They will be removed from this class."
        yes={removeAct.busy ? 'Removing…' : 'Remove'}
        bad
        busy={removeAct.busy}
        onYes={confirmRemove}
        onNo={() => setRemoving(null)}
      />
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

const DEFAULT_TT_DAYS: TimetableDay['day'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DEFAULT_TT_PERIODS = ['Period 1', 'Period 2', 'Period 3', 'Period 4', 'Period 5', 'Period 6'];

const initialTimetable = (tt?: TimetableData): TimetableData => {
  const periods = tt?.periods?.length ? [...tt.periods] : [...DEFAULT_TT_PERIODS];
  const byDay = new Map((tt?.days ?? []).map((d) => [d.day, d]));
  const days: TimetableDay[] = DEFAULT_TT_DAYS.map((day) => {
    const found = byDay.get(day);
    return {
      day,
      holiday: found ? !!found.holiday : day === 'Sun',
      cells: periods.map((_, i) => found?.cells?.[i] ?? ''),
    };
  });
  const merges: TimetableMerge[] = Array.isArray(tt?.merges) ? tt.merges.map((m) => ({ ...m })) : [];
  const colors: Record<string, string> = tt?.colors ? { ...tt.colors } : {};
  return { periods, days, merges, colors };
};

/** 5 cell colors distinct from day-label TINTS ([purple, green, coral, blue, yellow]). */
const CELL_COLORS = ['#CCF2EE', '#FFE0C2', '#FAD4E8', '#D9E2FF', '#E2EFCF'] as const;
const DAY_W = 62;
const HEAD_H = 44;

const splitLines = (value: string): [string, string, string] => {
  const parts = String(value ?? '').split('\n');
  return [parts[0] ?? '', parts[1] ?? '', parts[2] ?? ''];
};
const joinLines = (lines: [string, string, string]) =>
  lines.map((x) => x.trim()).filter(Boolean).slice(0, 3).join('\n');

const mergeAt = (merges: TimetableMerge[], row: number, col: number) =>
  merges.find((m) => row >= m.row && row < m.row + m.rowSpan && col >= m.col && col < m.col + m.colSpan);

const canSpan = (
  days: TimetableDay[],
  periodsCount: number,
  merges: TimetableMerge[],
  row: number,
  col: number,
  rowSpan: number,
  colSpan: number,
) => {
  if (rowSpan < 1 || colSpan < 1 || row + rowSpan > days.length || col + colSpan > periodsCount) return false;
  for (let r = row; r < row + rowSpan; r++) {
    if (days[r]?.holiday) return false;
    for (let cc = col; cc < col + colSpan; cc++) {
      const hit = mergeAt(merges, r, cc);
      if (hit && !(hit.row === row && hit.col === col)) return false;
    }
  }
  return true;
};

function TimetableScreen({ cls, onSaved, cancel }: { cls: ClassData; onSaved: () => void; cancel: () => void }) {
  const seed = initialTimetable(cls.timetable);
  const [editing, setEditing] = useState(false);
  const [periods, setPeriods] = useState<string[]>(seed.periods);
  const [days, setDays] = useState<TimetableDay[]>(seed.days);
  const [merges, setMerges] = useState<TimetableMerge[]>(seed.merges ?? []);
  const [colors, setColors] = useState<Record<string, string>>(seed.colors ?? {});
  const [editingCell, setEditingCell] = useState<{ dayIdx: number; colIdx: number } | null>(null);
  const [cellLines, setCellLines] = useState<[string, string, string]>(['', '', '']);
  const [cellColor, setCellColor] = useState<string>('');
  const [cellRowSpan, setCellRowSpan] = useState<number>(1);
  const [cellColSpan, setCellColSpan] = useState<number>(1);
  const [editingPeriod, setEditingPeriod] = useState<number | null>(null);
  const [periodLines, setPeriodLines] = useState<[string, string, string]>(['', '', '']);
  const [area, setArea] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [dragSel, setDragSel] = useState<{ r0: number; c0: number; r1: number; c1: number } | null>(null);
  const dragRef = useRef<{ r0: number; c0: number; r1: number; c1: number; active: boolean; timer: ReturnType<typeof setTimeout> | null }>({
    r0: 0, c0: 0, r1: 0, c1: 0, active: false, timer: null,
  });
  const wrapRef = useRef<View>(null);
  const wrapWinRef = useRef<{ cx: number; cy: number }>({ cx: 0, cy: 0 });
  const latestRef = useRef<any>({});
  const { busy, error, run } = useAction();

  const canEdit = cls.manages && editing;
  const dirty =
    JSON.stringify({ periods, days, merges, colors }) !==
    JSON.stringify({ periods: seed.periods, days: seed.days, merges: seed.merges ?? [], colors: seed.colors ?? {} });

  const resetToSeed = () => {
    setPeriods(seed.periods);
    setDays(seed.days);
    setMerges(seed.merges ?? []);
    setColors(seed.colors ?? {});
    setEditingCell(null);
    setEditingPeriod(null);
    setDragSel(null);
  };

  const openCell = (dayIdx: number, colIdx: number) => {
    if (!canEdit || days[dayIdx].holiday) return;
    const hit = mergeAt(merges, dayIdx, colIdx);
    const r = hit ? hit.row : dayIdx;
    const cc = hit ? hit.col : colIdx;
    setCellLines(splitLines(days[r].cells[cc] ?? ''));
    setCellColor(colors[`${r}:${cc}`] ?? '');
    setCellRowSpan(hit ? hit.rowSpan : 1);
    setCellColSpan(hit ? hit.colSpan : 1);
    setEditingCell({ dayIdx: r, colIdx: cc });
  };

  const commitCell = (val: string, nextColor: string, nextRowSpan: number, nextColSpan: number) => {
    if (!editingCell) return;
    const { dayIdx: r, colIdx: cc } = editingCell;
    // Update merges: remove existing at (r, cc), add new if span > 1
    const otherMerges = merges.filter((m) => !(m.row === r && m.col === cc));
    const safeSpan = canSpan(days, periods.length, otherMerges, r, cc, nextRowSpan, nextColSpan);
    const rSpan = safeSpan ? nextRowSpan : 1;
    const cSpan = safeSpan ? nextColSpan : 1;
    const nextMerges = rSpan > 1 || cSpan > 1 ? [...otherMerges, { row: r, col: cc, rowSpan: rSpan, colSpan: cSpan }] : otherMerges;

    // Update cell text & clear covered cells if merged
    const nextDays = days.map((d, di) => {
      if (di < r || di >= r + rSpan) return d;
      return {
        ...d,
        cells: d.cells.map((v, j) => {
          if (j < cc || j >= cc + cSpan) return v;
          if (di === r && j === cc) return val.trim();
          return '';
        }),
      };
    });

    // Update color map & clear covered colors
    const nextColors = { ...colors };
    for (let rr = r; rr < r + rSpan; rr++) {
      for (let j = cc; j < cc + cSpan; j++) {
        delete nextColors[`${rr}:${j}`];
      }
    }
    if (nextColor) nextColors[`${r}:${cc}`] = nextColor;

    setDays(nextDays);
    setMerges(nextMerges);
    setColors(nextColors);
    setEditingCell(null);
  };

  const toggleHoliday = (dayIdx: number) => {
    if (!canEdit) return;
    const nextHoliday = !days[dayIdx].holiday;
    setDays((prev) => prev.map((d, i) => (i === dayIdx ? { ...d, holiday: nextHoliday } : d)));
    if (nextHoliday) {
      setMerges((prev) => prev.filter((m) => dayIdx < m.row || dayIdx >= m.row + m.rowSpan));
    }
  };

  const addPeriod = () => {
    if (!canEdit || periods.length >= 16) return;
    const nextLabel = `Period ${periods.length + 1}`;
    setPeriods((prev) => [...prev, nextLabel]);
    setDays((prev) => prev.map((d) => ({ ...d, cells: [...d.cells, ''] })));
  };

  const openPeriod = (colIdx: number) => {
    if (!canEdit) return;
    setPeriodLines(splitLines(periods[colIdx]));
    setEditingPeriod(colIdx);
  };

  const savePeriod = () => {
    if (editingPeriod === null) return;
    const label = joinLines(periodLines) || `Period ${editingPeriod + 1}`;
    setPeriods((prev) => prev.map((p, i) => (i === editingPeriod ? label : p)));
    setEditingPeriod(null);
  };

  const removePeriod = () => {
    if (editingPeriod === null || periods.length <= 1) return;
    const idx = editingPeriod;
    setPeriods((prev) => prev.filter((_, i) => i !== idx));
    setDays((prev) => prev.map((d) => ({ ...d, cells: d.cells.filter((_, i) => i !== idx) })));
    setMerges((prev) =>
      prev.flatMap((m) => {
        if (idx < m.col) return [{ ...m, col: m.col - 1 }];
        if (idx >= m.col && idx < m.col + m.colSpan) {
          const nextSpan = m.colSpan - 1;
          return nextSpan > 1 || m.rowSpan > 1 ? [{ ...m, colSpan: nextSpan }] : [];
        }
        return [m];
      }),
    );
    setColors((prev) => {
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(prev)) {
        const [r, cc] = k.split(':').map(Number);
        if (cc === idx) continue;
        next[`${r}:${cc > idx ? cc - 1 : cc}`] = v;
      }
      return next;
    });
    setEditingPeriod(null);
  };

  const save = () =>
    run(async () => {
      await api.put(`/classes/${cls._id}/timetable`, { periods, days, merges, colors });
      setEditing(false);
      onSaved();
    });

  const tableW = Math.max(200, area.h - 16);
  const tableH = Math.max(200, area.w - 16);
  const gridW = Math.max(100, tableW - DAY_W);
  const gridH = Math.max(100, tableH - HEAD_H);
  const cellW = gridW / periods.length;
  const cellH = gridH / days.length;

  const cellFromPage = (pageX: number, pageY: number) => {
    const sx = pageX - wrapWinRef.current.cx;
    const sy = pageY - wrapWinRef.current.cy;
    // Inverse of 90deg clockwise rotation: localX = sy, localY = -sx
    const gx = sy + tableW / 2 - DAY_W;
    const gy = -sx + tableH / 2 - HEAD_H;
    const cc = Math.max(0, Math.min(periods.length - 1, Math.floor(gx / cellW)));
    const r = Math.max(0, Math.min(days.length - 1, Math.floor(gy / cellH)));
    return { r, cc };
  };

  const applyDragMerge = (r0: number, c0: number, r1: number, c1: number) => {
    const minR = Math.min(r0, r1);
    const maxR = Math.max(r0, r1);
    const minC = Math.min(c0, c1);
    const maxC = Math.max(c0, c1);
    const rSpan = maxR - minR + 1;
    const cSpan = maxC - minC + 1;
    if (rSpan === 1 && cSpan === 1) return;
    // Remove any merge fully or partially replaced only if we don't hit a holiday
    for (let r = minR; r <= maxR; r++) {
      if (days[r]?.holiday) return;
    }
    const others = merges.filter((m) => {
      const disjoint = m.row + m.rowSpan <= minR || m.row > maxR || m.col + m.colSpan <= minC || m.col > maxC;
      return disjoint;
    });
    const nextMerges = [...others, { row: minR, col: minC, rowSpan: rSpan, colSpan: cSpan }];
    const anchorText = days[minR].cells[minC] ?? '';
    const anchorColor = colors[`${minR}:${minC}`] ?? '';
    const nextDays = days.map((d, di) => {
      if (di < minR || di > maxR) return d;
      return {
        ...d,
        cells: d.cells.map((v, j) => {
          if (j < minC || j > maxC) return v;
          if (di === minR && j === minC) return anchorText;
          return '';
        }),
      };
    });
    const nextColors = { ...colors };
    for (let rr = minR; rr <= maxR; rr++) {
      for (let j = minC; j <= maxC; j++) delete nextColors[`${rr}:${j}`];
    }
    if (anchorColor) nextColors[`${minR}:${minC}`] = anchorColor;
    setDays(nextDays);
    setMerges(nextMerges);
    setColors(nextColors);
  };

  latestRef.current = { manages: canEdit, days, merges, colors, cellFromPage, applyDragMerge, openCell };

  const gridPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !!latestRef.current.manages,
      onMoveShouldSetPanResponder: () => dragRef.current.active,
      onPanResponderTerminationRequest: () => !dragRef.current.active,
      onPanResponderGrant: (e) => {
        const { pageX, pageY } = e.nativeEvent;
        const measureAndStart = () => {
          const { r, cc } = latestRef.current.cellFromPage(pageX, pageY);
          if (latestRef.current.days[r]?.holiday) return;
          dragRef.current = { r0: r, c0: cc, r1: r, c1: cc, active: false, timer: null };
          dragRef.current.timer = setTimeout(() => {
            dragRef.current.active = true;
            setDragSel({ r0: r, c0: cc, r1: r, c1: cc });
          }, 300);
        };
        if (wrapRef.current) {
          wrapRef.current.measureInWindow((wx, wy, ww, wh) => {
            wrapWinRef.current = { cx: wx + ww / 2, cy: wy + wh / 2 };
            measureAndStart();
          });
        } else {
          measureAndStart();
        }
      },
      onPanResponderMove: (e) => {
        if (!dragRef.current.active) {
          if (dragRef.current.timer && (Math.abs(e.nativeEvent.pageX) || Math.abs(e.nativeEvent.pageY))) {
            // keep timer until long press fires
          }
          return;
        }
        const { pageX, pageY } = e.nativeEvent;
        const { r, cc } = latestRef.current.cellFromPage(pageX, pageY);
        if (latestRef.current.days[r]?.holiday) return;
        if (r !== dragRef.current.r1 || cc !== dragRef.current.c1) {
          dragRef.current.r1 = r;
          dragRef.current.c1 = cc;
          setDragSel({ r0: dragRef.current.r0, c0: dragRef.current.c0, r1: r, c1: cc });
        }
      },
      onPanResponderRelease: () => {
        const cur = dragRef.current;
        if (cur.timer) {
          clearTimeout(cur.timer);
          cur.timer = null;
        }
        if (cur.active) {
          cur.active = false;
          setDragSel(null);
          latestRef.current.applyDragMerge(cur.r0, cur.c0, cur.r1, cur.c1);
        } else {
          // Short tap -> open cell editor
          latestRef.current.openCell(cur.r0, cur.c0);
        }
      },
      onPanResponderTerminate: () => {
        if (dragRef.current.timer) {
          clearTimeout(dragRef.current.timer);
          dragRef.current.timer = null;
        }
        dragRef.current.active = false;
        setDragSel(null);
      },
    }),
  ).current;

  // Build render list of visible cells/merges skipping cells covered by a merge block
  const covered = new Set<string>();
  for (const m of merges) {
    for (let r = m.row; r < m.row + m.rowSpan; r++) {
      for (let cc = m.col; cc < m.col + m.colSpan; cc++) {
        if (!(r === m.row && cc === m.col)) covered.add(`${r}:${cc}`);
      }
    }
  }

  return (
    <>
      <Header
        title="Timetable"
        subtitle={canEdit ? `${cls.name} · Editing` : cls.name}
        onBack={() => {
          if (editing) {
            resetToSeed();
            setEditing(false);
          } else {
            cancel();
          }
        }}
        right={
          cls.manages ? (
            editing ? (
              <Row gap={8}>
                {periods.length < 16 ? <IconButton icon="plus" label="Add period" bg={c.yellow} onPress={addPeriod} /> : null}
                <IconButton
                  icon="close"
                  label="Stop editing"
                  onPress={() => {
                    resetToSeed();
                    setEditing(false);
                  }}
                />
              </Row>
            ) : (
              <IconButton icon="pencil" label="Edit timetable" bg={c.yellow} onPress={() => setEditing(true)} />
            )
          ) : undefined
        }
      />
      <View
        ref={wrapRef}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width !== area.w || height !== area.h) setArea({ w: width, h: height });
          wrapRef.current?.measureInWindow((wx, wy, ww, wh) => {
            wrapWinRef.current = { cx: wx + ww / 2, cy: wy + wh / 2 };
          });
        }}
      >
        {error ? (
          <View style={{ position: 'absolute', top: 8, left: 12, right: 12, zIndex: 10 }}>
            <Note bad text={error} />
          </View>
        ) : null}
        {area.w > 0 && area.h > 0 ? (
          <View style={{ width: tableW, height: tableH, transform: [{ rotate: '90deg' }] }}>
            <Card lift={4} pad={[0, 0]} gap={0} style={{ flex: 1 }}>
              <View style={[tt.table, { flex: 1, borderRadius: 18, overflow: 'hidden' }]}>
                {/* Header row: DAY + all Period columns */}
                <View style={tt.headRow}>
                  <View style={tt.dayHead}>
                    <T size={11} lh={14} w={800} color={c.soft}>
                      DAY
                    </T>
                  </View>
                  {periods.map((p, ci) => {
                    const pLines = p.split('\n').filter(Boolean).slice(0, 3);
                    return (
                      <Pressable
                        key={ci}
                        disabled={!canEdit}
                        onPress={() => openPeriod(ci)}
                        style={[tt.periodHead, ci < periods.length - 1 && tt.colBorder]}
                      >
                        {pLines.map((ln, li) => (
                          <T
                            key={li}
                            size={li === 0 ? 10 : 8.5}
                            lh={li === 0 ? 12 : 10}
                            w={li === 0 ? 800 : 600}
                            color={li === 0 ? c.ink : c.soft}
                            lines={1}
                            style={{ textAlign: 'center' }}
                          >
                            {ln}
                          </T>
                        ))}
                      </Pressable>
                    );
                  })}
                </View>

                {/* Body: pinned DAY labels + absolute-positioned grid supporting row/col merges */}
                <View style={{ flexDirection: 'row', width: tableW, height: gridH }}>
                  <View style={{ width: DAY_W, height: gridH, borderRightWidth: 2, borderColor: c.ink }}>
                    {days.map((d, di) => (
                      <Pressable
                        key={d.day}
                        disabled={!canEdit}
                        onPress={() => toggleHoliday(di)}
                        style={[
                          tt.dayLabelAbs,
                          {
                            height: cellH,
                            backgroundColor: d.holiday ? '#FFE1DC' : TINTS[di % TINTS.length],
                          },
                          di < days.length - 1 && tt.rowBorder,
                        ]}
                      >
                        <T size={12} lh={14} w={800} color={d.holiday ? '#B42318' : c.ink}>
                          {d.day}
                        </T>
                        {d.holiday ? (
                          <T size={7} lh={9} w={800} color="#B42318">
                            OFF
                          </T>
                        ) : null}
                      </Pressable>
                    ))}
                  </View>

                  <View
                    style={{ width: gridW, height: gridH, position: 'relative' }}
                    {...(canEdit ? gridPan.panHandlers : {})}
                  >
                    {days.map((d, di) => {
                      if (d.holiday) {
                        return (
                          <View
                            key={`h-${d.day}`}
                            pointerEvents="none"
                            style={{
                              position: 'absolute',
                              left: 0,
                              top: di * cellH,
                              width: gridW,
                              height: cellH,
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: '#FFF1EE',
                              borderBottomWidth: di < days.length - 1 ? 1 : 0,
                              borderColor: c.line,
                            }}
                          >
                            <T size={13} lh={16} w={800} color="#B42318" style={{ letterSpacing: 3 }}>
                              HOLIDAY
                            </T>
                          </View>
                        );
                      }

                      return periods.map((_, ci) => {
                        const key = `${di}:${ci}`;
                        if (covered.has(key)) return null;
                        const hit = mergeAt(merges, di, ci);
                        const rSpan = hit ? hit.rowSpan : 1;
                        const cSpan = hit ? hit.colSpan : 1;
                        const rawVal = d.cells[ci] ?? '';
                        const lines = rawVal.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 3);
                        const bg = colors[key] ?? (di % 2 === 1 ? '#FAF9F6' : c.white);
                        return (
                          <View
                            key={key}
                            pointerEvents="none"
                            style={{
                              position: 'absolute',
                              left: ci * cellW,
                              top: di * cellH,
                              width: cSpan * cellW,
                              height: rSpan * cellH,
                              alignItems: 'center',
                              justifyContent: 'center',
                              paddingHorizontal: 4,
                              backgroundColor: bg,
                              borderRightWidth: ci + cSpan < periods.length ? 1 : 0,
                              borderBottomWidth: di + rSpan < days.length ? 1 : 0,
                              borderColor: c.line,
                            }}
                          >
                            {lines.length ? (
                              lines.map((ln, li) => (
                                <T
                                  key={li}
                                  size={li === 0 ? 10 : 8.5}
                                  lh={li === 0 ? 12 : 10.5}
                                  w={li === 0 ? 800 : 600}
                                  color={li === 0 ? c.ink : c.soft}
                                  lines={1}
                                  style={{ textAlign: 'center' }}
                                >
                                  {ln}
                                </T>
                              ))
                            ) : canEdit ? (
                              <T size={11} lh={14} w={600} color="#9CA3AF" style={{ textAlign: 'center' }}>
                                +
                              </T>
                            ) : null}
                          </View>
                        );
                      });
                    })}
                    {dragSel ? (
                      <View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          left: Math.min(dragSel.c0, dragSel.c1) * cellW,
                          top: Math.min(dragSel.r0, dragSel.r1) * cellH,
                          width: (Math.abs(dragSel.c1 - dragSel.c0) + 1) * cellW,
                          height: (Math.abs(dragSel.r1 - dragSel.r0) + 1) * cellH,
                          backgroundColor: 'rgba(59,130,246,0.22)',
                          borderWidth: 2.5,
                          borderColor: c.ink,
                        }}
                      />
                    ) : null}
                  </View>
                </View>
              </View>
            </Card>
          </View>
        ) : null}
      </View>

      {canEdit && dirty ? (
        <Footer>
          <Button title={busy ? 'Saving…' : 'Save timetable'} dark iconRight="check" flex off={busy} onPress={save} />
        </Footer>
      ) : null}

      {/* Edit cell popup: 3 lines + 5 colors + row/col merge */}
      <Modal
        visible={editingCell !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setEditingCell(null)}
      >
        <Pressable
          accessible={false}
          style={{ flex: 1, backgroundColor: 'rgba(26,26,26,0.45)', justifyContent: 'center', padding: 18 }}
          onPress={() => setEditingCell(null)}
        >
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%', maxWidth: 420, alignSelf: 'center', maxHeight: '92%' }}>
            <Pressable accessible={false}>
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Card lift={6} pad={[16, 16]} gap={10}>
                  <T size={18} lh={22} w={800} heading>
                    {editingCell ? `${days[editingCell.dayIdx].day} · ${periods[editingCell.colIdx].split('\n')[0]}` : 'Edit slot'}
                  </T>
                  {cls.subjects.length ? (
                    <Row gap={6} style={{ flexWrap: 'wrap' }}>
                      {cls.subjects.map((sub, i) => (
                        <Press
                          key={sub._id}
                          onPress={() => setCellLines([sub.name, cellLines[1], cellLines[2]])}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 999,
                            borderWidth: 1.5,
                            borderColor: c.ink,
                            backgroundColor: TINTS[i % TINTS.length],
                          }}
                        >
                          <T size={12} lh={15} w={700}>
                            {sub.name}
                          </T>
                        </Press>
                      ))}
                    </Row>
                  ) : null}
                  <Field
                    label="Line 1"
                    value={cellLines[0]}
                    onChangeText={(v) => setCellLines([v, cellLines[1], cellLines[2]])}
                    maxLength={38}
                  />
                  <Field
                    label="Line 2"
                    value={cellLines[1]}
                    onChangeText={(v) => setCellLines([cellLines[0], v, cellLines[2]])}
                    maxLength={38}
                  />
                  <Field
                    label="Line 3"
                    value={cellLines[2]}
                    onChangeText={(v) => setCellLines([cellLines[0], cellLines[1], v])}
                    maxLength={38}
                  />

                  {/* Color swatches: 5 colors distinct from day labels + reset */}
                  <Col gap={6}>
                    <T size={12} lh={15} w={700} color={c.soft}>
                      Cell color
                    </T>
                    <Row gap={10} style={{ alignItems: 'center' }}>
                      <Pressable
                        onPress={() => setCellColor('')}
                        style={[
                          tt.swatch,
                          { backgroundColor: c.white },
                          !cellColor && tt.swatchActive,
                        ]}
                      >
                        <T size={10} w={800} color={c.soft}>
                          ×
                        </T>
                      </Pressable>
                      {CELL_COLORS.map((hex) => (
                        <Pressable
                          key={hex}
                          onPress={() => setCellColor(hex)}
                          style={[
                            tt.swatch,
                            { backgroundColor: hex },
                            cellColor === hex && tt.swatchActive,
                          ]}
                        />
                      ))}
                    </Row>
                  </Col>

                  {cellRowSpan > 1 || cellColSpan > 1 ? (
                    <Link
                      title="Unmerge cells"
                      onPress={() => {
                        setCellRowSpan(1);
                        setCellColSpan(1);
                      }}
                      style={{ alignSelf: 'flex-start' }}
                    />
                  ) : null}

                  <Row gap={10}>
                    <Button title="Clear" height={42} flex onPress={() => commitCell('', '', 1, 1)} />
                    <Button title="Set" bg={c.green} height={42} flex onPress={() => commitCell(joinLines(cellLines), cellColor, cellRowSpan, cellColSpan)} />
                  </Row>
                </Card>
              </ScrollView>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>

      {/* Edit period header popup */}
      <Modal
        visible={editingPeriod !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setEditingPeriod(null)}
      >
        <Pressable
          accessible={false}
          style={{ flex: 1, backgroundColor: 'rgba(26,26,26,0.45)', justifyContent: 'center', padding: 20 }}
          onPress={() => setEditingPeriod(null)}
        >
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%', maxWidth: 400, alignSelf: 'center' }}>
            <Pressable accessible={false}>
              <Card lift={6} pad={[18, 18]} gap={10}>
                <T size={19} lh={24} w={800} heading>
                  Edit period
                </T>
                <Field
                  label="Line 1"
                  value={periodLines[0]}
                  onChangeText={(v) => setPeriodLines([v, periodLines[1], periodLines[2]])}
                  maxLength={24}
                  autoFocus
                />
                <Field
                  label="Line 2"
                  value={periodLines[1]}
                  onChangeText={(v) => setPeriodLines([periodLines[0], v, periodLines[2]])}
                  maxLength={24}
                />
                <Field
                  label="Line 3"
                  value={periodLines[2]}
                  onChangeText={(v) => setPeriodLines([periodLines[0], periodLines[1], v])}
                  maxLength={24}
                />
                <Row gap={10}>
                  {periods.length > 1 ? (
                    <Button title="Remove" bg={c.coral} height={42} flex onPress={removePeriod} />
                  ) : (
                    <Button title="Cancel" height={42} flex onPress={() => setEditingPeriod(null)} />
                  )}
                  <Button title="Save" bg={c.green} height={42} flex onPress={savePeriod} />
                </Row>
              </Card>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </>
  );
}

const tt = StyleSheet.create({
  table: { flexDirection: 'column', width: '100%', height: '100%', backgroundColor: c.white },
  headRow: {
    flexDirection: 'row',
    height: HEAD_H,
    borderBottomWidth: 2,
    borderColor: c.ink,
    backgroundColor: c.cream,
  },
  dayHead: {
    width: DAY_W,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 2,
    borderColor: c.ink,
  },
  periodHead: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  dayLabelAbs: {
    width: DAY_W,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colBorder: { borderRightWidth: 1, borderColor: c.line },
  rowBorder: { borderBottomWidth: 1, borderColor: c.line },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchActive: {
    borderWidth: 2.5,
    borderColor: c.ink,
  },
  stepper: {
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: c.ink,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: c.cream,
  },
  stepBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: c.ink,
    backgroundColor: c.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
