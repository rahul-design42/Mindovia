import { useState } from 'react';
import { View } from 'react-native';

import api from '@/services/api';
import { Note, useAction, useFresh, useLoad, Waiting } from '@/ui/data';
import { plural } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { CheckLine } from '@/ui/inputs';
import { Button, Card, Col, Field, go, Link, Press, Row, T, Tabs, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { FORM, Grid, Split } from '@/ui/wide';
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
  classes: { _id: string; name: string; students: number; slots: { subjectId: string; subject: string; mine: boolean; taken: boolean; away: number }[] }[];
};
function Staff({ space }: { space: Space }) {
  const { data, error, viewing, reload } = useLoad<Overview>(`/attendance/space/${space._id}`);
  useFresh(reload);
  const [setting, setSetting] = useState(false);
  if (!data) return <Waiting error={error} retry={reload} />;
  return (
    <>
      <Row style={{ justifyContent: 'space-between' }}>
        <Heading title={dayName(data.today)} />
        {data.manage ? <Link title={setting ? 'Close' : 'How it is taken'} onPress={() => setSetting(!setting)} /> : null}
      </Row>
      {viewing ? (
        <Quiet text={[data.rules.by === 'subject' ? 'Taken in each subject' : 'Taken once a day', `low below ${data.rules.low}%`, data.rules.leaveCounts ? 'leave counts as absence' : ''].filter(Boolean).join(' · ')} />
      ) : null}
      {setting ? (
        <RulesCard
          institution={space._id}
          rules={data.rules}
          done={async () => {
            await reload();
            setSetting(false);
          }}
        />
      ) : null}
      {data.holiday ? <Note icon="calendar" text={`Holiday today: ${data.holiday}`} /> : null}
      {data.classes.length === 0 ? <Quiet text={viewing ? 'No classes yet.' : 'No classes of yours yet.'} /> : null}
      <Grid min={400}>
        {data.classes.map((k) => (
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
              <Link title="Report" onPress={() => go('attendanceReport', { id: k._id })} />
            </Row>
            {k.students && !data.holiday
              ? k.slots.map((s) => (
                <Press
                  key={s.subjectId}
                  row
                  gap={10}
                  label={`${k.name} ${s.subject} attendance`}
                  onPress={() => go('attendanceSheet', { id: k._id, subject: s.subjectId })}
                  style={{ minHeight: 48, paddingHorizontal: 12, borderWidth: 2, borderColor: c.ink, borderRadius: 14, backgroundColor: s.taken ? c.white : s.mine ? c.yellow : c.white }}
                >
                  <T w={700} style={{ flex: 1 }} lines={1}>
                    {s.subject || (s.taken ? 'Marked' : viewing ? 'Not taken yet' : 'Take attendance')}
                  </T>
                  {s.taken ? <Tag title={s.away ? `${s.away} absent` : 'Nobody absent'} bg={s.away ? c.coral : c.green} style={{ alignSelf: 'center' }} /> : <Icon name="chevron" size={20} stroke={2.5} />}
                </Press>
              ))
              : null}
          </Card>
        ))}
      </Grid>
    </>
  );
}

function RulesCard({ institution, rules, done }: { institution: string; rules: Rules; done: () => Promise<void> }) {
  const [by, setBy] = useState(rules.by);
  const [low, setLow] = useState(String(rules.low));
  const [leaveCounts, setLeaveCounts] = useState(rules.leaveCounts);
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      await api.put(`/attendance/space/${institution}/rules`, { by, low: Number(low), leaveCounts });
      await done();
    });
  return (
    <Card lift={4} gap={12} style={FORM}>
      <Tabs items={['Once a day', 'In each subject']} initial={by === 'subject' ? 1 : 0} onChange={(i) => setBy(i ? 'subject' : 'day')} />
      <Field label="Low below, in percent" value={low} onChangeText={(v) => setLow(v.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" />
      <CheckLine title="Leave counts as absence" on={leaveCounts} onChange={setLeaveCounts} />
      <Note bad text={error} />
      <Button title={busy ? 'Saving…' : 'Save'} icon="check" bg={c.green} height={44} off={busy || !low || Number(low) > 100} onPress={save} />
    </Card>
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
