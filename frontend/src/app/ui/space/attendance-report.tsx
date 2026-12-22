import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { plural } from '@/ui/exams';
import { download } from '@/ui/files';
import { Body, Card, Col, go, Header, IconButton, Link, Press, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { type Counts, pct, type Rules } from '@/ui/space/attendance';
import { Quiet } from '@/ui/space/shared';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';
import { dateOf, dayKey } from '@/ui/when';

type Report = {
  class: { _id: string; name: string; institutionId: string };
  rules: Rules;
  taken: number;
  students: ({ _id: string; displayName: string; avatar?: string; percent: number | null; low: boolean; left: boolean } & Counts)[];
};

/** Everyone in a class with their attendance: a month, or all of it. Params: id (class). */
export default function AttendanceReportScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [month, setMonth] = useState(dayKey(new Date()).slice(0, 7));
  const [all, setAll] = useState(false);
  const [low, setLow] = useState(false);
  const { data, error, viewing, reload } = useLoad<Report>(id ? `/attendance/class/${id}/report?month=${all ? '' : month}` : null);
  const { busy, error: problem, run } = useAction();
  const turn = (by: number) => {
    const d = dateOf(`${month}-01`);
    setMonth(dayKey(new Date(d.getFullYear(), d.getMonth() + by, 1)).slice(0, 7));
  };
  const save = () =>
    run(async () => {
      const res = await api.post(`/attendance/class/${id}/download`, { month: all ? '' : month });
      await download(res.data.data.path);
    });
  const short = data?.students.filter((s) => s.low) ?? [];
  const shown = low ? short : (data?.students ?? []);
  return (
    <Screen size="page">
      <Header
        title="Attendance report"
        subtitle={data?.class.name}
        right={data?.taken && !viewing ? <IconButton icon="download" label="Download the report" onPress={busy ? undefined : save} /> : undefined}
      />
      <Body>
        <Tabs items={['Month', 'All']} onChange={(i) => setAll(i === 1)} />
        {all ? null : (
          <Row gap={10}>
            <T size={19} lh={24} w={800} heading style={{ flex: 1 }}>
              {dateOf(`${month}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
            </T>
            <IconButton icon="back" label="Earlier month" onPress={() => turn(-1)} />
            <IconButton icon="next" label="Later month" onPress={month >= dayKey(new Date()).slice(0, 7) ? undefined : () => turn(1)} style={{ opacity: month >= dayKey(new Date()).slice(0, 7) ? 0.4 : 1 }} />
          </Row>
        )}
        <Note bad text={problem} />
        {!data ? (
          <Waiting error={id ? error : 'Open a class first.'} retry={reload} />
        ) : !data.taken ? (
          <Quiet text="No attendance taken in this time." />
        ) : (
          <>
            <Card lift={3} pad={[10, 14]} gap={10} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T w={700} style={{ flex: 1 }}>
                {data.rules.by === 'subject' ? `Taken ${data.taken} times` : plural(data.taken, 'day')}
              </T>
              {short.length ? <Link title={low ? 'Show everyone' : `${short.length} below ${data.rules.low}%`} onPress={() => setLow(!low)} /> : null}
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
                      {[`${s.P} present`, s.L ? `${s.L} late` : '', s.A ? `${s.A} absent` : '', s.E ? `${s.E} on leave` : '', s.left ? 'left the class' : ''].filter(Boolean).join(' · ')}
                    </T>
                  </Col>
                  <Tag title={pct(s.percent)} bg={s.percent === null ? c.white : s.low ? c.coral : c.green} style={{ alignSelf: 'center' }} />
                </Press>
              ))}
            </Grid>
          </>
        )}
      </Body>
    </Screen>
  );
}
