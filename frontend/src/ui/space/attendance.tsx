import { useState } from 'react';
import { View } from 'react-native';

import { Note, useFresh, useLoad, Waiting } from '@/ui/data';
import { plural } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Card, Col, go, Press, Row, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid, Split } from '@/ui/wide';
import { dateOf, dayKey, dayName, MonthGrid } from '@/ui/when';

import { can, Heading, Quiet, type Space } from './shared';

export type Mark = 'P' | 'A' | 'L' | 'E';
export const MARK: Record<Mark, { name: string; bg: string }> = {
  P: { name: 'Present', bg: c.green },
  A: { name: 'Absent', bg: c.coral },
  L: { name: 'Late', bg: c.yellow },
  E: { name: 'On leave', bg: c.blue },
};
export type Rules = { by: 'day' | 'subject'; low: number; leaveCounts: boolean };
export type Counts = { P: number; A: number; L: number; E: number };
export const pct = (n: number | null) => (n === null ? '–' : `${n}%`);

/** The Attendance part of an institution: a student's own record; for staff their classes, and how it is taken. */
export function Attendance({ space }: { space: Space }) {
  return can(space).student ? <Record institution={space._id} /> : <Staff space={space} />;
}

type Overview = {
  rules: Rules;
  manage: boolean;
  today: string;
  holiday: string | null;
  classes: {
    _id: string;
    name: string;
    attendanceBy?: 'class' | 'subject';
    students: number;
    slots: { subjectId: string; subject: string; students?: number; mine: boolean; taken: boolean; away: number }[];
  }[];
};
function Staff({ space }: { space: Space }) {
  const { data, error, viewing, reload } = useLoad<Overview>(`/attendance/space/${space._id}`);
  useFresh(reload);
  if (!data) return <Waiting error={error} retry={reload} />;
  return (
    <>
      <Heading title={dayName(data.today)} />
      {data.holiday ? <Note icon="calendar" text={`Holiday today: ${data.holiday}`} /> : null}
      {data.classes.length === 0 ? <Quiet text={viewing ? 'No classes yet.' : 'No classes of yours yet.'} /> : null}
      <Grid min={400}>
        {data.classes.map((k) => {
          const isSubjectWise = k.attendanceBy === 'subject';
          if (!isSubjectWise) {
            const slot = k.slots[0];
            return (
              <Press
                key={k._id}
                label={`${k.name} attendance report`}
                onPress={() => go('attendanceReport', { id: k._id })}
              >
                <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Tile size={42} bg={c.purple}>
                    <Icon name="grad" size={20} />
                  </Tile>
                  <Col flex>
                    <T size={17} w={700} lines={1}>
                      {k.name}
                    </T>
                    <T size={14} lh={18} w={600} color={c.soft}>
                      {plural(k.students, 'student')}
                    </T>
                  </Col>
                  <Icon name="chevron" size={20} stroke={2.5} />
                </Card>
              </Press>
            );
          }
          return (
            <Card key={k._id} lift={4} gap={10}>
              <Row gap={12}>
                <Tile size={42} bg={c.purple}>
                  <Icon name="grad" size={20} />
                </Tile>
                <Col flex>
                  <T size={17} w={700} lines={1}>
                    {k.name}
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft}>
                    {plural(k.students, 'student')}
                  </T>
                </Col>
              </Row>
              {k.slots.length === 0 ? (
                <Quiet text="No subjects yet." />
              ) : (
                k.slots.map((s) => (
                  <Press
                    key={s.subjectId}
                    row
                    gap={10}
                    label={`${k.name} ${s.subject} attendance report`}
                    onPress={() => go('attendanceReport', { id: k._id, subject: s.subjectId, subjectName: s.subject })}
                    style={{
                      minHeight: 48,
                      paddingHorizontal: 12,
                      borderWidth: 2,
                      borderColor: c.ink,
                      borderRadius: 14,
                      backgroundColor: c.white,
                    }}
                  >
                    <Col flex>
                      <T w={700} lines={1}>
                        {s.subject || k.name}
                      </T>
                      {s.students !== undefined ? (
                        <T size={12} lh={16} w={600} color={c.soft}>
                          {plural(s.students, 'student')}
                        </T>
                      ) : null}
                    </Col>
                    <Icon name="chevron" size={20} stroke={2.5} />
                  </Press>
                ))
              )}
            </Card>
          );
        })}
      </Grid>
    </>
  );
}

type RecordData = {
  student: { _id: string; displayName: string };
  today: string;
  month: string;
  first: string;
  percent: number | null;
  low: boolean;
  count: Counts;
  groups: ({ title: string; percent: number | null } & Counts)[];
  days: { day: string; class: string; subject: string; mark: Mark }[];
  holidays: { day: string; title: string }[];
};
/** One student's attendance: the percentage, each class or subject, and a month of days. */
export function Record({ institution, student }: { institution: string; student?: string }) {
  const [month, setMonth] = useState(dayKey(new Date()).slice(0, 7));
  const [day, setDay] = useState('');
  const { data, error, reload } = useLoad<RecordData>(`/attendance/space/${institution}/record?month=${month}${student ? `&student=${student}` : ''}`);
  // The month before stays on the screen while the next one loads.
  const [last, setLast] = useState(data);
  if (data && data !== last) setLast(data);
  const shown = data ?? last;
  if (!shown) return <Waiting error={error} retry={reload} />;
  const marks = (key: string) => shown.days.filter((d) => d.day === key);
  const off = (key: string) => shown.holidays.find((h) => h.day === key)?.title;
  // Several subjects on one day: the colour is of the worst of them.
  const worst = (key: string) => (['A', 'L', 'E', 'P'] as const).find((m) => marks(key).some((x) => x.mark === m));
  return (
    <Split
      first
      side={
        <>
          <Card bg={shown.low ? c.coral : c.yellow} pad={18} lift={5} gap={4}>
            <T size={15} lh={20} w={700}>
              Attendance
            </T>
            <T size={44} lh={52} w={800} heading>
              {pct(shown.percent)}
            </T>
          </Card>
          <Row gap={10}>
            {(['P', 'L', 'A', 'E'] as const).map((m) => (
              <Card key={m} bg={MARK[m].bg} flex pad={[8, 10]} radius={16} lift={3}>
                <T size={22} lh={28} w={800}>
                  {shown.count[m]}
                </T>
                <T size={13} lh={17} w={700} lines={1}>
                  {MARK[m].name}
                </T>
              </Card>
            ))}
          </Row>
          {shown.groups.length > 1 ? (
            <Card lift={4} gap={10}>
              {shown.groups.map((g) => (
                <Row key={g.title} gap={10}>
                  <T w={700} style={{ flex: 1 }} lines={1}>
                    {g.title}
                  </T>
                  <T w={800}>{pct(g.percent)}</T>
                </Row>
              ))}
            </Card>
          ) : null}
        </>
      }
      main={
        <Card lift={4} gap={12}>
          <MonthGrid
            month={dateOf(`${month}-01`)}
            onMonth={(d) => {
              setMonth(dayKey(d).slice(0, 7));
              setDay('');
            }}
            min={`${shown.first}-01`}
            max={shown.today}
            chosen=""
            tint={(key) => {
              const m = worst(key);
              return m ? { bg: MARK[m].bg, say: MARK[m].name } : off(key) ? { bg: c.line, say: `Holiday, ${off(key)}` } : undefined;
            }}
            onPick={setDay}
          />
          {day ? (
            <View style={{ gap: 6, borderTopWidth: 2, borderColor: c.line, paddingTop: 10 }}>
              <T w={800}>{dayName(day)}</T>
              {off(day) ? <Quiet text={`Holiday: ${off(day)}`} /> : null}
              {!off(day) && !marks(day).length ? <Quiet text="Nothing marked." /> : null}
              {marks(day).map((m, i) => (
                <Row key={i} gap={10}>
                  <T w={600} style={{ flex: 1 }} lines={1}>
                    {[m.class, m.subject].filter(Boolean).join(' · ')}
                  </T>
                  <Tag title={MARK[m.mark].name} bg={MARK[m.mark].bg} />
                </Row>
              ))}
            </View>
          ) : null}
        </Card>
      }
    />
  );
}
