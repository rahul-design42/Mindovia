import { useAuth } from '@/context/AuthContext';
import { type Membership, TINTS, useLoad, Waiting } from '@/ui/data';
import { Icon, type IconName } from '@/ui/icons';
import { Body, BottomNav, Card, Col, go, Press, Screen, T, Tag, Tile, TopBar } from '@/ui/kit';
import type { ScreenKey } from '@/ui/routes';
import { Avatar } from '@/ui/pictures';
import { AdminSpaces } from '@/ui/space/admin-spaces';
import { isShut } from '@/ui/space/shared';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

type Add = { icon: IconName; title: string; note: string; key: ScreenKey; params?: Record<string, string> };

// Students join. A teacher can also work alone or open an institution, one of the two.
// An institution account sets its institution up from Home.
const addFor = (role: string | undefined, owns: boolean): Add[] => {
  if (role === 'Institution Admin') return []; // runs the institution made at sign-up, and nothing else
  const join: Add = { icon: 'plus', title: 'Join an institution', note: 'Find one, or use a code', key: 'joinCode' };
  if (role !== 'Teacher') return [join];
  if (owns) return [join];
  return [
    join,
    { icon: 'person', title: 'Teach on your own', note: 'A space for your own students', key: 'createInstitution', params: { solo: '1' } },
    { icon: 'building', title: 'Open an institution', note: 'A school, college or coaching centre', key: 'createInstitution' },
  ];
};

/** Design 12: Learn hub. For a platform admin it is called Space, and lists every space there is instead of their own. */
export default function LearnScreen() {
  const { user } = useAuth();
  const admin = user?.globalRole === 'Platform Admin';
  const { data, error, reload } = useLoad<Membership[]>(admin ? null : '/institutions/memberships');
  const owns = !!data?.some((m) => m.role === 'Owner' && m.institution.status !== 'Rejected');
  return (
    <Screen size="page">
      <TopBar eyebrow={admin ? 'All of Mindoviaa' : 'Your spaces'} title={admin ? 'Space' : 'Learn'} />
      <Body gap={16}>
        <Press onPress={() => go('personal')}>
          <Card bg={c.yellow} pad={16} lift={5} style={{ flexDirection: 'row', alignItems: 'center' }} gap={12}>
            <Tile size={46}>
              <Icon name="target" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Personal learning
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Your own exams and practice
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Card>
        </Press>
        {admin ? <AdminSpaces /> : <>
        <T size={19} lh={24} w={800} heading>
          Your institutions
        </T>
        {!data ? <Waiting error={error} retry={reload} /> : null}
        {data?.length === 0 ? (
          <T size={15} lh={21} w={600} color={c.soft}>
            You have not joined one yet.
          </T>
        ) : null}
        <Grid min={340} gap={16}>
          {data?.map((m, i) => (
            <Press key={m.institution._id} onPress={() => go(m.state === 'member' ? 'space' : 'institutionStatus', { id: m.institution._id })}>
              <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Avatar uri={m.institution.logo} name={m.institution.name} size={44} bg={TINTS[i % TINTS.length]} square />
                <Col flex>
                  <T size={17} w={700} lines={1}>
                    {m.institution.name}
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                    {[m.state === 'member' ? (m.title ?? m.role) : 'Request sent', m.institution.city].filter(Boolean).join(' · ')}
                  </T>
                </Col>
                {m.state === 'requested' || m.institution.status === 'Pending Approval' ? (
                  <Tag title="Pending" bg={c.yellow} style={{ alignSelf: 'center' }} />
                ) : isShut(m.institution) ? (
                  <Tag title={m.institution.status === 'Suspended' ? 'Suspended' : m.institution.status === 'Rejected' ? 'Not approved' : 'Closed'} bg={c.coral} style={{ alignSelf: 'center' }} />
                ) : (
                  <Icon name="chevron" size={20} stroke={2.5} />
                )}
              </Card>
            </Press>
          ))}
        </Grid>
        <Grid min={340} gap={16}>
          {(data ? addFor(user?.globalRole, owns) : []).map((a) => (
            <Press
              key={a.title}
              row
              gap={12}
              onPress={() => go(a.key, a.params)}
              style={{
                paddingVertical: 12,
                paddingHorizontal: 16,
                borderRadius: 20,
                borderWidth: 2.5,
                borderColor: c.ink,
                borderStyle: 'dashed',
              }}
            >
              <Tile size={46}>
                <Icon name={a.icon} />
              </Tile>
              <Col flex>
                <T size={17} w={700}>
                  {a.title}
                </T>
                <T size={14} lh={18} w={600} color={c.soft}>
                  {a.note}
                </T>
              </Col>
            </Press>
          ))}
        </Grid>
        </>}
      </Body>
      <BottomNav active="Learn" />
    </Screen>
  );
}
