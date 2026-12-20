import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import api from '@/services/api';
import { day, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { plural } from '@/ui/exams';
import { Icon, type IconName } from '@/ui/icons';
import { RadioCards } from '@/ui/inputs';
import { back, Body, Button, Card, Col, go, Header, Link, MenuRow, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { Heading } from '@/ui/space/shared';
import { c } from '@/ui/theme';

type Detail = {
  _id: string;
  displayName: string;
  username: string;
  avatar?: string;
  role: string;
  title: string;
  joinedAt: string;
  email?: string;
  classes: { _id: string; name: string; subjects: string[]; own: boolean }[];
  /** A teacher's own profile, if they wrote one. */
  about?: { title: string; tagline: string; biography: string; subjects: string[]; qualifications: string[] };
  /** A student's exams here. Shown to staff and to the student. */
  exams?: { taken: number; average: number | null };
  can: { remove: boolean; admin: boolean; role: boolean; attendance: boolean; fees: boolean };
  roleId?: string | null;
  roles?: { _id: string; name: string }[];
};

/** The coloured left side of a person's card. */
const side = {
  width: '38%',
  padding: 14,
  gap: 6,
  alignItems: 'center',
  justifyContent: 'center',
  borderRightWidth: 2.5,
  borderColor: c.ink,
} as const;

/** Design 43: one teacher or student of an institution. Params: id (institution), user. */
export default function MemberScreen() {
  const { id, user } = useLocalSearchParams<{ id?: string; user?: string }>();
  const { data, error, reload } = useLoad<Detail>(id && user ? `/institutions/${id}/members/${user}` : null);
  const [removing, setRemoving] = useState(false);
  const { busy, error: problem, run } = useAction();
  const student = data?.role === 'Student';
  const change = (body: object) =>
    run(async () => {
      try {
        await api.patch(`/institutions/${id}/members/${user}/role`, body);
      } finally {
        await reload();
      }
    });
  const remove = async () => {
    const ok = await run(() => api.delete(`/institutions/${id}/members/${user}`));
    setRemoving(false);
    if (ok) back();
  };
  const roles = data?.roles ?? [];

  return (
    <Screen>
      <Header title={student ? 'Student' : data ? 'Teacher' : 'Person'} />
      <Body gap={16}>
        {!data ? (
          <Waiting error={id && user ? error : 'Open a person from an institution.'} retry={reload} />
        ) : (
          <>
            <Card pad={0} lift={5} style={{ flexDirection: 'row', overflow: 'hidden' }}>
              <View style={[side, { backgroundColor: student ? c.blue : c.green }]}>
                <Avatar uri={data.avatar} name={data.displayName} size={78} bg={c.white} />
                <T size={18} lh={23} w={800} center>
                  {data.displayName}
                </T>
                <T size={13} lh={17} w={600} center lines={1}>
                  @{data.username}
                </T>
              </View>
              <View style={{ flex: 1, padding: 14, gap: 10, justifyContent: 'center' }}>
                <Tag title={data.title} bg={c.yellow} style={{ alignSelf: 'flex-start' }} />
                {(
                  [
                    ['Joined', day(data.joinedAt)],
                    ['Email', data.email],
                    [student ? 'Classes' : 'Teaches', data.classes.length ? plural(data.classes.length, 'class').replace(/classs$/, 'classes') : ''],
                    ['Exams taken', data.exams ? String(data.exams.taken) : ''],
                    ['Average', data.exams && data.exams.average !== null ? `${data.exams.average}%` : ''],
                  ] as [string, string | undefined][]
                )
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <View key={label}>
                      <T size={12} lh={15} w={700} color={c.soft}>
                        {label.toUpperCase()}
                      </T>
                      <T size={label === 'Email' ? 13 : 15} lh={20} w={700}>
                        {value}
                      </T>
                    </View>
                  ))}
              </View>
            </Card>
            {data.about?.title || data.about?.tagline ? (
              <T size={15} lh={21} w={600}>
                {[data.about.title, data.about.tagline].filter(Boolean).join(' · ')}
              </T>
            ) : null}
            {data.about?.biography ? (
              <Card lift={4} gap={8}>
                <T size={17} w={800}>
                  About
                </T>
                <T size={15} lh={22} w={600}>
                  {data.about.biography}
                </T>
              </Card>
            ) : null}
            {data.about?.subjects.length || data.about?.qualifications.length ? (
              <Card lift={4} gap={10}>
                {data.about.subjects.length ? (
                  <Row gap={8} style={{ flexWrap: 'wrap' }}>
                    {data.about.subjects.map((x) => (
                      <Tag key={x} title={x} bg={c.purple} />
                    ))}
                  </Row>
                ) : null}
                {data.about.qualifications.map((x) => (
                  <T key={x} size={15} lh={21} w={600}>
                    {x}
                  </T>
                ))}
              </Card>
            ) : null}
            {student && data.can.attendance ? (
              <MenuRow icon="check" bg={c.blue} title="Attendance" onPress={() => go('attendanceRecord', { id: id!, user: user!, name: data.displayName })} />
            ) : null}
            {student && data.can.fees ? <MenuRow icon="rupee" bg={c.green} title="Fees" onPress={() => go('studentFees', { id: id!, user: user! })} /> : null}
            {data.classes.length ? (
              <>
                <Heading title={student ? 'Classes' : 'Teaches'} />
                {data.classes.map((k) => (
                  <Row key={k._id} gap={12}>
                    <Tile size={42} bg={c.purple}>
                      <Icon name="grad" size={20} />
                    </Tile>
                    <Col flex>
                      <T size={17} w={700} lines={1}>
                        {k.name}
                      </T>
                      {student ? null : (
                        <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                          {[k.own ? 'Class teacher' : '', ...k.subjects].filter(Boolean).join(' · ')}
                        </T>
                      )}
                    </Col>
                  </Row>
                ))}
              </>
            ) : null}
            <Note bad text={problem} />
            {data.can.role && roles.length ? (
              <Col gap={8}>
                <Heading title="Role" />
                <RadioCards
                  key={data.roleId ?? 'plain'}
                  label="Role"
                  initial={Math.max(0, roles.findIndex((r) => r._id === data.roleId) + 1)}
                  onChange={(i) => change({ roleId: i ? roles[i - 1]._id : null })}
                  items={[
                    { icon: 'person' as IconName, title: 'Teacher', note: 'What every teacher may do' },
                    ...roles.map((r) => ({ icon: 'key' as IconName, title: r.name, note: 'A role made here' })),
                  ]}
                />
              </Col>
            ) : null}
            {data.can.admin ? <Button title="Make a teacher" icon="person" off={busy} onPress={() => change({ role: 'Teacher' })} /> : null}
            {data.can.remove ? (
              <View style={{ alignItems: 'center' }}>
                <Link title="Remove from the institution" onPress={() => setRemoving(true)} />
              </View>
            ) : null}
          </>
        )}
      </Body>
      <Confirm
        open={removing}
        title={`Remove ${data?.displayName ?? 'this person'}?`}
        text="They leave its classes too."
        yes={busy ? 'Removing…' : 'Remove'}
        bad
        busy={busy}
        onYes={remove}
        onNo={() => setRemoving(false)}
      />
    </Screen>
  );
}
