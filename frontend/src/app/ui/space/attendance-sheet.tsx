import { useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Animated, PanResponder, ScrollView, View } from 'react-native';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { plural, when } from '@/ui/exams';
import { back, Body, Button, Card, Footer, go, Header, IconButton, Link, Press, Row, Screen, T, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { type Mark, MARK } from '@/ui/space/attendance';
import { Quiet } from '@/ui/space/shared';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';
import { DayDialog, dayName } from '@/ui/when';

type Sheet = {
  class: { _id: string; name: string };
  day: string;
  today: string;
  holiday: string | null;
  slots: { subjectId: string; subject: string }[];
  subjectId: string;
  subject: string;
  canSave: boolean;
  canPickDay?: boolean;
  rev: number;
  takenAt: string | null;
  takenBy: string;
  students: { _id: string; displayName: string; avatar?: string; mark: Mark | null; left: boolean }[];
  changes: { by: string; at: string; student: string; from: Mark | ''; to: Mark }[];
};

/** Takes or shows the attendance of a class on one day. Params: id (class), subject, day. */
export default function AttendanceSheetScreen() {
  const p = useLocalSearchParams<{ id?: string; subject?: string; day?: string }>();
  const [day, setDay] = useState(p.day ?? '');
  const [subject, setSubject] = useState(p.subject ?? '');
  const [picking, setPicking] = useState(false);
  const { data, error, reload } = useLoad<Sheet>(p.id ? `/attendance/class/${p.id}?day=${day}&subject=${subject}` : null);
  return (
    <Screen size="page">
      <Header
        title={data?.class.name ?? 'Attendance'}
        subtitle={data ? [p.subject && data.subject ? data.subject : '', dayName(data.day)].filter(Boolean).join(' · ') : undefined}
        right={
          data ? (
            <Row gap={8}>
              {data.canPickDay !== false ? <IconButton icon="chart" label="Report" onPress={() => go('attendanceReport', { id: p.id! })} /> : null}
              {data.canPickDay !== false ? <IconButton icon="calendar" label="Another day" onPress={() => setPicking(true)} /> : null}
            </Row>
          ) : undefined
        }
      />
      {data ? (
        <Marking
          key={`${data.day}/${data.subjectId}/${data.rev}`}
          data={data}
          lockedSubject={!!p.subject}
          onSubject={setSubject}
          reload={reload}
        />
      ) : (
        <Body>
          <Waiting error={p.id ? error : 'Open a class first.'} retry={reload} />
        </Body>
      )}
      {picking && data ? (
        <DayDialog
          value={data.day}
          max={data.today}
          onClose={() => setPicking(false)}
          onPick={(d) => {
            setDay(d);
            setPicking(false);
          }}
        />
      ) : null}
    </Screen>
  );
}

function Marking({ data, lockedSubject, onSubject, reload }: { data: Sheet; lockedSubject?: boolean; onSubject: (id: string) => void; reload: () => Promise<void> }) {
  const [marks, setMarks] = useState<Record<string, Mark | null>>(() =>
    Object.fromEntries(data.students.map((s) => [s._id, s.mark])),
  );
  const [showChanges, setShowChanges] = useState(false);
  const { busy, error, run } = useAction();
  const count = (m: Mark | null) => data.students.filter((s) => (marks[s._id] ?? null) === m).length;
  const markedCount = data.students.filter((s) => marks[s._id] !== null && marks[s._id] !== undefined).length;
  const changed = data.students.some((s) => (marks[s._id] ?? null) !== (s.mark ?? null));
  const save = () =>
    run(async () => {
      await api.put(`/attendance/class/${data.class._id}`, {
        day: data.day,
        subjectId: data.subjectId,
        rev: data.rev,
        explicit: true,
        marks: Object.fromEntries(Object.entries(marks).filter(([, m]) => m !== null)),
      });
      back();
    });
  return (
    <>
      <Body gap={10}>
        {!lockedSubject && data.slots.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4, paddingRight: 4 }}>
            {data.slots.map((s) => {
              const on = s.subjectId === data.subjectId;
              return (
                <Press
                  key={s.subjectId}
                  accessibilityState={{ selected: on }}
                  onPress={() => onSubject(s.subjectId)}
                  style={{ height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 2.5, borderColor: c.ink, justifyContent: 'center', backgroundColor: on ? c.ink : c.white }}
                >
                  <T size={15} w={700} color={on ? c.white : c.ink}>
                    {s.subject}
                  </T>
                </Press>
              );
            })}
          </ScrollView>
        ) : null}
        {data.holiday ? <Note icon="calendar" text={`Holiday: ${data.holiday}`} /> : null}
        {data.rev ? <Quiet text={`Taken by ${data.takenBy} · ${when(data.takenAt!)}`} /> : null}
        {!data.rev && !data.holiday ? <Quiet text="Not taken." /> : null}
        {!data.students.length ? <Quiet text={data.subjectId ? 'No students in this subject yet.' : 'No students in this class yet.'} /> : null}
        {data.canSave && data.students.length ? (
          <T size={13} lh={18} w={600} color={c.soft}>
            Swipe left for Present, right for Absent.
          </T>
        ) : null}
        {data.rev || data.canSave ? (
          <Grid rows min={440} gap={10}>
            {data.students.map((s, i) => {
              const current = marks[s._id] ?? null;
              const isPresent = current === 'P' || current === 'L';
              const isAbsent = current === 'A';
              const rowBg = isAbsent ? '#FFE5E0' : isPresent ? '#E8F7EE' : c.white;
              const tagTitle = current ? MARK[current].name : 'Not marked';
              const tagBg = isAbsent ? c.coral : isPresent ? c.green : current === 'E' ? c.yellow : c.cream;
              return (
                <SwipeRow
                  key={s._id}
                  enabled={data.canSave}
                  onPresent={() => setMarks((prev) => ({ ...prev, [s._id]: 'P' }))}
                  onAbsent={() => setMarks((prev) => ({ ...prev, [s._id]: 'A' }))}
                >
                  <Row
                    gap={12}
                    style={{
                      minHeight: 58,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      backgroundColor: rowBg,
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderColor: c.ink,
                    }}
                  >
                    <Avatar uri={s.avatar} name={s.displayName} size={40} bg={TINTS[i % TINTS.length]} />
                    <T size={16} lh={20} w={700} lines={2} style={{ flex: 1 }}>
                      {s.displayName}
                    </T>
                    <Tag title={tagTitle} bg={tagBg} />
                  </Row>
                </SwipeRow>
              );
            })}
          </Grid>
        ) : null}
        {data.changes.length ? (
          <Link title={showChanges ? 'Hide the corrections' : plural(data.changes.length, 'correction')} onPress={() => setShowChanges(!showChanges)} style={{ alignSelf: 'flex-start' }} />
        ) : null}
        {showChanges ? (
          <Card lift={3} gap={8}>
            {data.changes.map((x, i) => (
              <View key={i}>
                <T size={15} lh={20} w={700}>{`${x.student}: ${x.from ? MARK[x.from].name : 'Not marked'} → ${MARK[x.to].name}`}</T>
                <T size={13} lh={17} w={600} color={c.soft}>{`${x.by} · ${when(x.at)}`}</T>
              </View>
            ))}
          </Card>
        ) : null}
        <Note bad text={error} />
        {error ? <Link title="Open it again" onPress={() => void reload()} style={{ alignSelf: 'flex-start' }} /> : null}
      </Body>
      {data.canSave && data.students.length ? (
        <Footer>
          <T size={14} lh={18} w={700} style={{ flex: 1, alignSelf: 'center' }}>
            {`${count('P') + count('L')} present · ${count('A')} absent${count(null) ? ` · ${count(null)} not marked` : ''}`}
          </T>
          <Button title={busy ? 'Saving…' : 'Save'} dark iconRight="check" off={busy || !changed || !markedCount} onPress={save} style={{ minWidth: 130 }} />
        </Footer>
      ) : null}
    </>
  );
}

function SwipeRow({
  enabled,
  onPresent,
  onAbsent,
  children,
}: {
  enabled: boolean;
  onPresent: () => void;
  onAbsent: () => void;
  children: React.ReactNode;
}) {
  const dx = useRef(new Animated.Value(0)).current;
  const latest = useRef({ enabled, onPresent, onAbsent });
  latest.current = { enabled, onPresent, onAbsent };
  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => latest.current.enabled && Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
      onPanResponderMove: (_, g) => {
        dx.setValue(Math.max(-96, Math.min(96, g.dx)));
      },
      onPanResponderRelease: (_, g) => {
        // Swipe left -> Present, swipe right -> Absent. No swipe leaves it unchanged.
        if (g.dx < -52) latest.current.onPresent();
        else if (g.dx > 52) latest.current.onAbsent();
        Animated.spring(dx, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 6 }).start();
      },
      onPanResponderTerminate: () => {
        Animated.spring(dx, { toValue: 0, useNativeDriver: true, speed: 22, bounciness: 6 }).start();
      },
    }),
  ).current;

  return (
    <View style={{ overflow: 'hidden', borderRadius: 14 }}>
      <View
        style={{
          position: 'absolute',
          inset: 0,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          backgroundColor: c.cream,
        }}
      >
        <View style={{ backgroundColor: c.coral, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1.5, borderColor: c.ink }}>
          <T size={12} lh={16} w={800}>
            Absent
          </T>
        </View>
        <View style={{ backgroundColor: c.green, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1.5, borderColor: c.ink }}>
          <T size={12} lh={16} w={800}>
            Present
          </T>
        </View>
      </View>
      <Animated.View style={{ transform: [{ translateX: dx }] }} {...(enabled ? responder.panHandlers : {})}>
        {children}
      </Animated.View>
    </View>
  );
}
