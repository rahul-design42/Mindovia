import { useAuth } from '@/context/AuthContext';
import { day, TINTS, today, useLoad, Waiting } from '@/ui/data';
import { Body, BottomNav, Button, Card, Col, go, IconButton, MenuRow, Link, Row, Screen, T, Tag, TopBar } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

type Dashboard = {
  stats: Record<string, number>;
  pendingInstitutionRequests: { _id: string; name: string }[];
};
type Users = {
  total: number;
  users: {
    _id: string;
    displayName: string;
    avatar?: string;
    globalRole: string;
    createdAt: string;
  }[];
};

/** Design 10: Platform admin home. The Home tab for a platform admin. */
export default function AdminHomeScreen() {
  const { user } = useAuth();
  const dash = useLoad<Dashboard>('/dashboard/admin');
  const list = useLoad<Users>('/users/admin/all');
  const stats = dash.data?.stats;
  const waiting = dash.data?.pendingInstitutionRequests ?? [];
  return (
    <Screen>
      <TopBar
        eyebrow={today()}
        title={`Hey, ${user?.displayName?.split(' ')[0] ?? ''}!`}
        right={<IconButton icon="bell" label="Notifications" onPress={() => go('notifications')} />}
      />
      <Body gap={18}>
        {!stats || !list.data ? (
          <Waiting
            error={dash.error ?? list.error}
            retry={() => {
              void dash.reload();
              void list.reload();
            }}
          />
        ) : (
          <>
            <Card bg={waiting.length ? c.yellow : c.white} pad={18} lift={5} gap={8}>
              <Tag title="NEEDS YOU" rotate={-3} spaced bg={waiting.length ? c.white : c.green} />
              {waiting.length ? (
                <>
                  <T size={24} lh={29} w={800} heading style={{ marginTop: 2 }}>
                    {waiting.length === 1 ? '1 institution to check' : `${waiting.length} institutions to check`}
                  </T>
                  <T size={15} lh={20} w={600} lines={2}>
                    {waiting.map((i) => i.name).join(', ')}
                  </T>
                  <Button title="Review now" dark arrow onPress={() => go('adminModeration')} style={{ marginTop: 6 }} />
                </>
              ) : (
                <>
                  <T size={24} lh={29} w={800} heading style={{ marginTop: 2 }}>
                    All clear
                  </T>
                  <T size={15} lh={20} w={600} color={c.soft}>
                    No institution is waiting for approval.
                  </T>
                </>
              )}
            </Card>

            <Col gap={10}>
              <T size={19} lh={24} w={800} heading>
                The platform today
              </T>
              <Row gap={16} style={{ flexWrap: 'wrap', alignItems: 'stretch' }}>
                {(
                  [
                    ['Students', stats.totalStudents, c.blue],
                    ['Teachers', stats.totalTeachers, c.green],
                    ['Institutions', stats.totalInstitutions, c.coral],
                    ['Institution admins', stats.totalAdmins, c.purple],
                    ['Seen today', stats.activeUsersToday, c.yellow],
                  ] as const
                ).map(([title, count, bg]) => (
                  <Card key={title} bg={bg} pad={[12, 14]} radius={18} lift={4} style={{ flexGrow: 1, flexBasis: 130 }}>
                    <T size={14} lh={18} w={700} lines={1}>
                      {title}
                    </T>
                    <T size={30} lh={36} w={800}>
                      {count}
                    </T>
                  </Card>
                ))}
              </Row>
            </Col>

            <Card lift={5} gap={12}>
              <T size={19} lh={24} w={800} heading>
                Manage
              </T>
              <MenuRow
                icon="people"
                bg={c.blue}
                title="Users"
                note={`${list.data.total} ${list.data.total === 1 ? 'account' : 'accounts'}`}
                onPress={() => go('adminUsers')}
              />
              <MenuRow
                icon="building"
                bg={c.purple}
                title="Institutions to check"
                note={waiting.length ? `${waiting.length} waiting` : 'None waiting'}
                onPress={() => go('adminModeration')}
              />
              <MenuRow icon="file" bg={c.green} title="Exams and papers" note="Every exam on the platform" onPress={() => go('adminExams')} />
            </Card>

            <Card lift={5} gap={12}>
              <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
                <T size={19} lh={24} w={800} heading>
                  Newest accounts
                </T>
                <Link title="All users" onPress={() => go('adminUsers')} />
              </Row>
              {list.data.users.slice(0, 4).map((u, i) => (
                <Row key={u._id} gap={12}>
                  <Avatar uri={u.avatar} name={u.displayName} size={42} bg={TINTS[i % TINTS.length]} />
                  <Col flex>
                    <T size={17} w={700} lines={1}>
                      {u.displayName}
                    </T>
                    <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                      {u.globalRole} · joined {day(u.createdAt)}
                    </T>
                  </Col>
                </Row>
              ))}
            </Card>
          </>
        )}
      </Body>
      <BottomNav active="Home" />
    </Screen>
  );
}
