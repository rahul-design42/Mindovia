import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { plural } from '@/ui/exams';
import { download } from '@/ui/files';
import { Body, Button, Card, Col, go, Header, IconButton, Link, Press, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { type Counts, pct, type Rules } from '@/ui/space/attendance';
import { Quiet } from '@/ui/space/shared';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';
import { dateOf, DayDialog, dayKey, dayName } from '@/ui/when';

type Report = {
  class: { _id: string; name: string; institutionId: string };
  rules: Rules;
  taken: number;
  students: ({ _id: string; displayName: string; avatar?: string; percent: number | null; low: boolean; left: boolean } & Counts)[];
};

const MODES = ['This month', 'This week', 'Whole year', 'All', 'Custom'] as const;

const weekBounds = () => {
  const now = new Date();
  const diff = (now.getDay() + 6) % 7; // Monday start
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diff);
  return { from: dayKey(start), to: dayKey(now) };
};

const yearBounds = () => {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  return { from: dayKey(start), to: dayKey(now) };
};

/** Everyone in a class with their attendance and native .xlsx Excel export. Params: id (class). */
export default function AttendanceReportScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const today = dayKey(new Date());
  const [mode, setMode] = useState(0); // 0 Month, 1 Week, 2 Year, 3 All, 4 Custom
  const [month, setMonth] = useState(today.slice(0, 7));
  const [customFrom, setCustomFrom] = useState(weekBounds().from);
  const [customTo, setCustomTo] = useState(today);
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const [low, setLow] = useState(false);

  const range =
    mode === 1 ? weekBounds() : mode === 2 ? yearBounds() : mode === 4 ? { from: customFrom, to: customTo } : null;
  const query = range
    ? `from=${range.from}&to=${range.to}`
    : mode === 0
      ? `month=${month}`
      : 'month=';

  const { data, error, viewing, reload } = useLoad<Report>(id ? `/attendance/class/${id}/report?${query}` : null);
  const { busy, error: problem, run } = useAction();

  const turn = (by: number) => {
    const d = dateOf(`${month}-01`);
    setMonth(dayKey(new Date(d.getFullYear(), d.getMonth() + by, 1)).slice(0, 7));
  };

  const save = () =>
    run(async () => {
      const body = range ? { from: range.from, to: range.to } : { month: mode === 0 ? month : '' };
      const res = await api.post(`/attendance/class/${id}/download`, body);
      await download(res.data.data.path);
    });

  const short = data?.students.filter((s) => s.low) ?? [];
  const shown = low ? short : (data?.students ?? []);

  return (
    <Screen size="page">
      <Header
        title="Attendance report"
        subtitle={data?.class.name}
        right={data?.taken && !viewing ? <IconButton icon="download" label="Export Excel (.xlsx)" onPress={busy ? undefined : save} /> : undefined}
      />
      <Body>
        <Tabs items={[...MODES]} scroll initial={mode} onChange={setMode} />

        {mode === 0 ? (
          <Row gap={10}>
            <T size={19} lh={24} w={800} heading style={{ flex: 1 }}>
              {dateOf(`${month}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
            </T>
            <IconButton icon="back" label="Earlier month" onPress={() => turn(-1)} />
            <IconButton
              icon="next"
              label="Later month"
              onPress={month >= today.slice(0, 7) ? undefined : () => turn(1)}
              style={{ opacity: month >= today.slice(0, 7) ? 0.4 : 1 }}
            />
          </Row>
        ) : mode === 4 ? (
          <Row gap={10} style={{ alignItems: 'center' }}>
            <Button title={`From: ${dayName(customFrom)}`} bg={c.white} flex height={42} onPress={() => setPicking('from')} />
            <Button title={`To: ${dayName(customTo)}`} bg={c.white} flex height={42} onPress={() => setPicking('to')} />
          </Row>
        ) : range ? (
          <T size={15} lh={20} w={700} color={c.soft}>
            {`${dayName(range.from)} – ${dayName(range.to)}`}
          </T>
        ) : null}

        <Note bad text={problem} />

        {!data ? (
          <Waiting error={id ? error : 'Open a class first.'} retry={reload} />
        ) : !data.taken ? (
          <Quiet text="No attendance taken in this time range." />
        ) : (
          <>
            <Card lift={3} pad={[10, 14]} gap={10} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T w={700} style={{ flex: 1 }}>
                {data.rules.by === 'subject' ? `Taken ${data.taken} times` : plural(data.taken, 'day')}
              </T>
              {short.length ? <Link title={low ? 'Show everyone' : `${short.length} below ${data.rules.low}%`} onPress={() => setLow(!low)} /> : null}
              {!viewing ? <Button title={busy ? 'Exporting…' : 'Excel'} icon="download" bg={c.green} height={38} padX={12} off={busy} onPress={save} /> : null}
            </Card>
            <Grid rows min={400}>
              {shown.map((s, i) => (
                <Press
                  key={s._id}
                  row
                  gap={12}
                  disabled={s.left}
                  onPress={() => go('attendanceRecord', { id: data.class.institutionId, user: s._id, name: s.displayName })}
                >
                  <Avatar uri={s.avatar} name={s.displayName} size={42} bg={TINTS[i % TINTS.length]} />
                  <Col flex>
                    <T size={17} w={700} lines={1}>
                      {s.displayName}
                    </T>
                    <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                      {[`${s.P} present`, s.L ? `${s.L} late` : '', s.A ? `${s.A} absent` : '', s.E ? `${s.E} on leave` : '', s.left ? 'left the class' : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </T>
                  </Col>
                  <Tag title={pct(s.percent)} bg={s.percent === null ? c.white : s.low ? c.coral : c.green} style={{ alignSelf: 'center' }} />
                </Press>
              ))}
            </Grid>
          </>
        )}
      </Body>
      {picking ? (
        <DayDialog
          value={picking === 'from' ? customFrom : customTo}
          max={today}
          onClose={() => setPicking(null)}
          onPick={(d) => {
            if (picking === 'from') {
              setCustomFrom(d);
              if (d > customTo) setCustomTo(d);
            } else {
              setCustomTo(d);
              if (d < customFrom) setCustomFrom(d);
            }
            setPicking(null);
          }}
        />
      ) : null}
    </Screen>
  );
}
