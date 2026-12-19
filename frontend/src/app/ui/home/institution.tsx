import { View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { day, Empty, isAdmin, type Membership, TINTS, useLoad, Waiting } from '@/ui/data';
import { swap } from '@/ui/exams';
import { Body, BottomNav, Button, Card, Col, go, IconButton, Row, Screen, T, Tag, TopBar } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

type Dashboard = {
  stats: { totalMembers: number; totalTeachers: number; newThisWeek: number; pendingRequests: number };
  oldestRequestAt: string | null;
  recentMembers: { name: string; avatar?: string; role: string; joinedAt: string }[];
};

/** Design 9: Institution admin home */
export default function InstitutionHomeScreen() {
  const { user } = useAuth();
  const spaces = useLoad<Membership[]>('/institutions/memberships');
  const mine = spaces.data?.filter((m) => m.state === 'member' && isAdmin(m.role)).map((m) => m.institution) ?? [];
  const place = mine.find((i) => i.status === 'Active') ?? mine.find((i) => i.status !== 'Rejected') ?? mine[0];
  const open = place?.status === 'Active';
  const dash = useLoad<Dashboard>(open ? `/institutions/${place._id}/dashboard` : null);

  return (
    <Screen>
      <TopBar
        eyebrow="Institution admin"
        title={`Hey, ${user?.displayName ?? ''}!`}
        right={<IconButton icon="bell" label="Notifications" onPress={() => go('notifications')} />}
      />
      <Body gap={16}>
        {!spaces.data ? (
          <Waiting error={spaces.error} retry={spaces.reload} />
        ) : !place ? (
          <Empty
            icon="building"
            title="Set up your institution"
            text="Tell us about it. We check every new institution before it opens."
            action="Start"
            onPress={() => go('createInstitution')}
          />
        ) : place.status === 'Rejected' ? (
          <Empty
            icon="info"
            title="Not approved"
            text={place.reviewNote ? `Reason: ${place.reviewNote}` : 'Mindovia did not approve this institution.'}
            action="Send a new one"
            onPress={() => go('createInstitution')}
          />
        ) : !open ? (
          <Empty
            icon="clock"
            title={place.status === 'Pending Approval' ? 'We are checking your institution' : `This institution is ${place.status.toLowerCase()}`}
            text={
              place.status === 'Pending Approval'
                ? 'Your join codes start working once it is approved. We will email you.'
                : 'New people cannot join it now.'
            }
          />
        ) : !dash.data ? (
          <Waiting error={dash.error} retry={dash.reload} />
        ) : (
          <>
            {dash.data.stats.pendingRequests ? (
              <Card bg={c.yellow} pad={18} lift={5} gap={8}>
                <Tag title="NEEDS YOU" rotate={-3} spaced />
                <T size={26} lh={30} w={800} heading style={{ marginTop: 2 }}>
                  {`${dash.data.stats.pendingRequests} request${dash.data.stats.pendingRequests === 1 ? '' : 's'}`}
                </T>
                <T size={15} lh={20} w={600}>
                  {dash.data.oldestRequestAt ? `The oldest is from ${day(dash.data.oldestRequestAt)}` : ''}
                </T>
                <Button title="Review requests" dark arrow onPress={() => swap('space', { tab: 'People' })} style={{ marginTop: 6 }} />
              </Card>
            ) : (
              <Card bg={c.yellow} pad={18} lift={5} gap={10}>
                <T size={22} lh={28} w={800} heading>
                  No one is waiting
                </T>
                <T size={15} lh={20} w={600}>
                  People join with these codes.
                </T>
                <Row gap={12}>
                  {(
                    [
                      ['Students', place.studentJoinCode],
                      ['Teachers', place.teacherJoinCode],
                    ] as const
                  ).map(([who, code]) => (
                    <Card key={who} pad={[8, 12]} radius={14} flex>
                      <T size={13} lh={16} w={700} color={c.soft}>
                        {who}
                      </T>
                      <T size={20} lh={26} w={800} style={{ letterSpacing: 2 }}>
                        {code}
                      </T>
                    </Card>
                  ))}
                </Row>
              </Card>
            )}
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
                <T size={14} lh={18} w={700}>
                  Members
                </T>
                <T size={30} lh={36} w={800}>
                  {dash.data.stats.totalMembers}
                </T>
                <T size={14} lh={18} w={600}>
                  {`${dash.data.stats.newThisWeek} new this week`}
                </T>
              </Card>
              <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
                <T size={14} lh={18} w={700}>
                  Teachers
                </T>
                <T size={30} lh={36} w={800}>
                  {dash.data.stats.totalTeachers}
                </T>
              </Card>
            </View>
            <Card lift={5} gap={10}>
              <T size={19} lh={24} w={800} heading>
                Newest members
              </T>
              {dash.data.recentMembers.map((m, i) => (
                <Row key={i} gap={12}>
                  <Avatar uri={m.avatar} name={m.name} size={44} bg={TINTS[i % TINTS.length]} />
                  <Col flex>
                    <T size={17} w={700} lines={1}>
                      {m.name}
                    </T>
                    <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                      {`${m.role} · joined ${day(m.joinedAt)}`}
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
