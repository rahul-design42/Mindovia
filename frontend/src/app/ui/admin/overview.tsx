import { Pressable } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { type AdminUser, roleName } from '@/ui/admin';
import { day, TINTS, today, useLoad, Waiting } from '@/ui/data';
import { useAppStatus } from '@/ui/gate';
import { Bell, Body, BottomNav, Card, Col, go, MenuRow, Row, Screen, T, Tag, TopBar } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';
import { Split } from '@/ui/wide';

type Overview = {
  stats: { students: number; teachers: number; institutions: number; seenToday: number; exams: number; suspended: number };
  waiting: { institutions: { _id: string; name: string }[]; reports: number; errors: number };
  newest: AdminUser[];
};
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Design 10: Platform admin home. What is waiting, the platform in numbers, and the way to every admin tool. */
export default function AdminHomeScreen() {
  const { user } = useAuth();
  const { data, error, reload } = useLoad<Overview>('/admin/overview');
  const status = useAppStatus();
  const places = data?.waiting.institutions.length ?? 0;
  const reports = data?.waiting.reports ?? 0;
  const errors = data?.waiting.errors ?? 0;
  const waiting = [
    places ? count(places, 'institution to check', 'institutions to check') : '',
    reports ? count(reports, 'report to answer', 'reports to answer') : '',
    errors ? count(errors, 'error to look at', 'errors to look at') : '',
  ].filter(Boolean);
  return (
    <Screen size="page">
      <TopBar eyebrow={today()} title={`Hey, ${user?.displayName?.split(' ')[0] ?? ''}!`} right={<Bell />} />
      <Body gap={18}>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : (
          <>
            {status?.maintenance ? (
              <MenuRow icon="lock" bg={c.coral} title="Closed for maintenance" note="Only admins can get in" onPress={() => go('adminSettings')} />
            ) : null}
            <Split
              gap={18}
              main={
                <>
                  <Card bg={waiting.length ? c.yellow : c.white} pad={18} lift={5} gap={6}>
                    <Tag title="NEEDS YOU" rotate={-3} spaced bg={waiting.length ? c.white : c.green} />
                    {waiting.length ? (
                      waiting.map((line) => (
                        <T key={line} size={21} lh={27} w={800} heading>
                          {line}
                        </T>
                      ))
                    ) : (
                      <T size={24} lh={29} w={800} heading style={{ marginTop: 2 }}>
                        All clear
                      </T>
                    )}
                  </Card>

                  <Card lift={5} gap={12}>
                    <MenuRow icon="people" bg={c.blue} title="Users" note="Accounts, suspension, admin team" onPress={() => go('adminUsers')} />
                    <MenuRow
                      icon="building"
                      bg={c.purple}
                      title="Institutions"
                      note={count(data.stats.institutions, 'open', 'open')}
                      onPress={() => go('adminInstitutions')}
                    />
                    <MenuRow
                      icon="file"
                      bg={c.green}
                      title="Exams"
                      note={count(data.stats.exams, 'published to institutions', 'published to institutions')}
                      onPress={() => go('adminExams')}
                    />
                    <MenuRow
                      icon="flag"
                      bg={c.coral}
                      title="Moderation"
                      note="New institutions and reports"
                      tag={places + reports ? String(places + reports) : undefined}
                      tagBg={c.yellow}
                      onPress={() => go('adminModeration', reports && !places ? { tab: '1' } : undefined)}
                    />
                    <MenuRow
                      icon="alert"
                      bg={c.yellow}
                      title="Error reports"
                      note="What went wrong in the app"
                      tag={errors ? String(errors) : undefined}
                      tagBg={c.yellow}
                      onPress={() => go('adminErrors')}
                    />
                  </Card>

                  <Col gap={10}>
                    <T size={19} lh={24} w={800} heading>
                      The platform today
                    </T>
                    <Row gap={16} style={{ flexWrap: 'wrap', alignItems: 'stretch' }}>
                      {(
                        [
                          ['Students', data.stats.students, c.blue],
                          ['Teachers', data.stats.teachers, c.green],
                          ['Institutions', data.stats.institutions, c.purple],
                          ['Seen today', data.stats.seenToday, c.yellow],
                          ['Suspended', data.stats.suspended, c.coral],
                        ] as const
                      ).map(([title, n, bg]) => (
                        <Card key={title} bg={bg} pad={[12, 14]} radius={18} lift={4} style={{ flexGrow: 1, flexBasis: 130 }}>
                          <T size={14} lh={18} w={700} lines={1}>
                            {title}
                          </T>
                          <T size={30} lh={36} w={800}>
                            {n}
                          </T>
                        </Card>
                      ))}
                    </Row>
                  </Col>
                </>
              }
              side={
                <Card lift={5} gap={12}>
                  <T size={19} lh={24} w={800} heading>
                    Newest accounts
                  </T>
                  {data.newest.map((u, i) => (
                    <Pressable key={u._id} accessibilityRole="button" accessibilityLabel={u.displayName} onPress={() => go('adminUser', { id: u._id })}>
                      <Row gap={12}>
                        <Avatar uri={u.avatar} name={u.displayName} size={42} bg={TINTS[i % TINTS.length]} />
                        <Col flex>
                          <T size={17} w={700} lines={1}>
                            {u.displayName}
                          </T>
                          <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                            {roleName(u.globalRole)} · joined {day(u.createdAt)}
                          </T>
                        </Col>
                      </Row>
                    </Pressable>
                  ))}
                </Card>
              }
            />
          </>
        )}
      </Body>
      <BottomNav active="Home" />
    </Screen>
  );
}
