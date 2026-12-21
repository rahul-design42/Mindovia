import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { plural } from '@/ui/exams';
import { download } from '@/ui/files';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, go, Header, IconButton, Press, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { rupees } from '@/ui/money';
import { Avatar } from '@/ui/pictures';
import { AddRow, Heading, Quiet } from '@/ui/space/shared';
import { c } from '@/ui/theme';
import { dayName } from '@/ui/when';
import { FORM, Grid } from '@/ui/wide';

export type Plan = { _id: string; title: string; parts: { _id: string; title: string; amount: number; dueOn: string }[] };
export type ClassFees = {
  class: { _id: string; name: string; institutionId: string };
  today: string;
  plans: Plan[];
  students: { _id: string; displayName: string; avatar?: string; charged: number; paid: number; outstanding: number; overdue: number; left: boolean }[];
};

/** The fees of one class and how each student stands. For those who look after fees. Params: id (class). */
export default function ClassFeesScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, viewing, reload } = useLoad<ClassFees>(id ? `/fees/class/${id}` : null);
  const [asking, setAsking] = useState(false);
  const [told, setTold] = useState(0);
  const { busy, error: problem, run } = useAction();
  const late = data?.students.filter((s) => s.overdue && !s.left).length ?? 0;
  return (
    <Screen size="page">
      <Header
        title="Fees"
        subtitle={data?.class.name}
        right={
          data?.plans.length && !viewing ? (
            <IconButton
              icon="download"
              label="Download the fees of this class"
              onPress={
                busy
                  ? undefined
                  : () =>
                    run(async () => {
                      const res = await api.post(`/fees/class/${id}/download`);
                      await download(res.data.data.path);
                    })
              }
            />
          ) : undefined
        }
      />
      <Body>
        {!data ? (
          <Waiting error={id ? error : 'Open a class from Fees.'} retry={reload} />
        ) : (
          <>
            <Grid min={400}>
              {data.plans.map((p) => (
                <Press key={p._id} label={viewing ? p.title : `Change ${p.title}`} disabled={viewing} onPress={() => go('feePlan', { id: data.class._id, plan: p._id })}>
                  <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Tile size={44} bg={c.green}>
                      <Icon name="rupee" size={20} />
                    </Tile>
                    <Col flex>
                      <T size={17} w={700} lines={1}>
                        {p.title}
                      </T>
                      <T size={14} lh={18} w={600} color={c.soft}>
                        {[rupees(p.parts.reduce((n, x) => n + x.amount, 0)), p.parts.length > 1 ? plural(p.parts.length, 'instalment') : ''].filter(Boolean).join(' · ')}
                      </T>
                      {viewing ? p.parts.map((x) => <T key={x._id} size={14} lh={19} w={600}>{`${x.title || p.title} · ${rupees(x.amount)} · due ${dayName(x.dueOn)}`}</T>) : null}
                    </Col>
                    {viewing ? null : <Icon name="chevron" size={20} stroke={2.5} />}
                  </Card>
                </Press>
              ))}
            </Grid>
            {viewing ? null : <AddRow title="Add a fee" onPress={() => go('feePlan', { id: data.class._id })} />}
            <Note bad text={problem} />
            {late && !viewing ? (
              <Button title={told ? `${plural(told, 'student')} reminded` : `Remind ${plural(late, 'student')} who ${late === 1 ? 'is' : 'are'} late`} icon="bell" off={busy || !!told} onPress={() => setAsking(true)} style={FORM} />
            ) : null}
            <Heading title={`Students ${data.students.length}`} />
            {data.students.length === 0 ? <Quiet text="No students in this class yet." /> : null}
            <Grid rows min={400}>
              {data.students.map((s, i) => (
                <Press key={s._id} row gap={12} onPress={() => go('studentFees', { id: data.class.institutionId, user: s._id })}>
                  <Avatar uri={s.avatar} name={s.displayName} size={42} bg={TINTS[i % TINTS.length]} />
                  <Col flex>
                    <T size={17} w={700} lines={1}>
                      {s.displayName}
                    </T>
                    <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                      {[`${rupees(s.paid)} of ${rupees(s.charged)} paid`, s.left ? 'left the class' : ''].filter(Boolean).join(' · ')}
                    </T>
                  </Col>
                  {s.outstanding ? (
                    <Tag title={s.overdue ? `${rupees(s.overdue)} late` : rupees(s.outstanding)} bg={s.overdue ? c.coral : c.yellow} style={{ alignSelf: 'center' }} />
                  ) : s.charged ? (
                    <Tag title="Paid" bg={c.green} style={{ alignSelf: 'center' }} />
                  ) : (
                    <Row />
                  )}
                </Press>
              ))}
            </Grid>
          </>
        )}
      </Body>
      <Confirm
        open={asking}
        title={`Remind ${plural(late, 'student')}?`}
        yes={busy ? 'Sending…' : 'Remind'}
        busy={busy}
        onYes={async () => {
          await run(async () => {
            const res = await api.post(`/fees/class/${id}/remind`);
            setTold(res.data.data.reminded);
          });
          setAsking(false);
        }}
        onNo={() => setAsking(false)}
      />
    </Screen>
  );
}
