import { useAuth } from '@/context/AuthContext';
import { day, Empty, isAdmin, type Membership, useLoad, Waiting } from '@/ui/data';
import { Body, BottomNav, Button, Card, go, Bell, Screen, T, Tag, TopBar } from '@/ui/kit';
import { SettingsPanel } from '@/ui/space/settings-panel';
import { c } from '@/ui/theme';

type Dashboard = {
  stats: { totalMembers: number; totalTeachers: number; newThisWeek: number; pendingRequests: number };
  oldestRequestAt: string | null;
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
      <TopBar eyebrow="Institution admin" title={`Hey, ${user?.displayName ?? ''}!`} right={<Bell />} />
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
                : place.status === 'Suspended'
                  ? `${place.reviewNote ? `Reason: ${place.reviewNote}. ` : ''}Nobody new can join and nothing new can be published until Mindovia restores it.`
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
                <Button
                  title="Review requests"
                  dark
                  arrow
                  onPress={() => go('spaceSection', { id: place._id, part: 'People' })}
                  style={{ marginTop: 6 }}
                />
              </Card>
            ) : null}
            <SettingsPanel id={place._id} />
          </>
        )}
      </Body>
      <BottomNav active="Home" />
    </Screen>
  );
}
