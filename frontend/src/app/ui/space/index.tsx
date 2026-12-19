import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { Empty, isAdmin, type Membership, Note, useLoad, Waiting } from '@/ui/data';
import { plural } from '@/ui/exams';
import { Icon, type IconName } from '@/ui/icons';
import { Body, BottomNav, Card, go, Header, IconButton, Press, Row, Screen, T, Tag, Tile, TopBar } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { Overview } from '@/ui/space/overview';
import { can, type Space } from '@/ui/space/shared';
import { c } from '@/ui/theme';

export const PARTS = ['Classes', 'Exams', 'Library', 'Homework', 'Notices', 'Calendar', 'People'] as const;
export type Part = (typeof PARTS)[number];

/**
 * Design 34: an institution. Its front page shows a tile for each thing that happens in it, then what is new;
 * each tile opens a page of its own (space/section).
 * A student or teacher opens it from Learn (param id). An institution account has it as its second main tab (no id).
 */
export default function SpaceScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { user } = useAuth();
  const asTab = !params.id && user?.globalRole === 'Institution Admin';
  const own = useLoad<Membership[]>(asTab ? '/institutions/memberships' : null);
  const id = params.id ?? own.data?.find((m) => m.state === 'member' && isAdmin(m.role))?.institution._id;
  const { data, error, reload } = useLoad<Space>(id ? `/learning/space/${id}` : null);

  const kind = data ? [data.institutionType, data.city].filter(Boolean).join(' · ') : undefined;
  const gear =
    data && !asTab && (can(data).holds('settings') || can(data).holds('roles')) ? (
      <IconButton icon="gear" label="Institution settings" onPress={() => go('spaceSettings', { id: data._id })} />
    ) : undefined;
  const missing = asTab && own.data && !id;
  const tiles: { title: Part | 'About'; icon: IconName; bg: string; note: string; badge?: string }[] = data
    ? [
        {
          title: 'Classes',
          icon: 'grad',
          bg: c.purple,
          note: can(data).student ? 'Yours and others' : plural(data.stats.classes, 'class').replace(/classs$/, 'classes'),
        },
        { title: 'Exams', icon: 'file', bg: c.blue, note: can(data).student ? 'Take and review' : 'Set and mark' },
        { title: 'Library', icon: 'book', bg: c.yellow, note: 'Notes and lectures' },
        {
          title: 'Homework',
          icon: 'pencil',
          bg: c.green,
          note: can(data).student ? 'Hand in your work' : 'Give and check',
          badge: data.homeworkToDo ? `${data.homeworkToDo} to do` : data.homeworkToCheck ? `${data.homeworkToCheck} to check` : undefined,
        },
        { title: 'Notices', icon: 'horn', bg: c.coral, note: 'From the staff' },
        { title: 'Calendar', icon: 'calendar', bg: c.purple, note: 'Dates to know' },
        {
          title: 'People',
          icon: 'people',
          bg: c.blue,
          note: `${data.stats.teachers + data.stats.students} here`,
          badge: data.waiting ? `${data.waiting} waiting` : undefined,
        },
        { title: 'About', icon: 'info', bg: c.white, note: 'Who we are' },
      ]
    : [];
  const open = (title: Part | 'About') =>
    title === 'About' ? go('institutionStatus', { id: data!._id, inside: '1' }) : go('spaceSection', { id: data!._id, part: title });

  return (
    <Screen>
      {asTab ? (
        <TopBar eyebrow={kind ?? 'Your institution'} title={data?.name ?? 'Institution'} right={gear} />
      ) : (
        <Header title={data?.name ?? 'Institution'} subtitle={kind} right={gear} />
      )}
      <Body gap={16}>
        {missing ? (
          <Empty icon="building" title="No institution yet" text="This account has no institution. Set one up from Home." />
        ) : !data ? (
          <Waiting
            error={own.error ?? (id || asTab ? error : 'Open an institution from the Learn tab.')}
            retry={() => {
              void own.reload();
              void reload();
            }}
          />
        ) : (
          <>
            {data.status === 'Pending Approval' ? (
              <Note icon="clock" text="Mindovia is checking this institution. It opens once it is approved." />
            ) : null}
            {data.status === 'Suspended' ? (
              <Note
                bad
                text={data.reviewNote ? `Mindovia suspended this institution: ${data.reviewNote}` : 'Mindovia has suspended this institution.'}
              />
            ) : null}
            {data.status === 'Rejected' ? (
              <Note bad text={data.reviewNote ? `Not approved: ${data.reviewNote}` : 'Mindovia did not approve this institution.'} />
            ) : null}
            <Row gap={10}>
              <Avatar uri={data.logo} name={data.name} size={58} bg={c.yellow} square />
              {(
                [
                  ['Students', data.stats.students, c.blue],
                  ['Teachers', data.stats.teachers, c.green],
                  ['Classes', data.stats.classes, c.purple],
                ] as const
              ).map(([title, count, bg]) => (
                <Card key={title} bg={bg} pad={[6, 10]} radius={14} flex>
                  <T size={20} lh={25} w={800}>
                    {count}
                  </T>
                  <T size={12} lh={16} w={700} lines={1}>
                    {title}
                  </T>
                </Card>
              ))}
            </Row>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {tiles.map((t) => (
                <Press key={t.title} label={t.title} onPress={() => open(t.title)} style={{ width: '48%', flexGrow: 1 }}>
                  <Card lift={4} pad={14} gap={10}>
                    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Tile size={46} bg={t.bg}>
                        <Icon name={t.icon} />
                      </Tile>
                      {t.badge ? <Tag title={t.badge} bg={c.coral} /> : null}
                    </Row>
                    <View>
                      <T size={18} lh={23} w={800}>
                        {t.title}
                      </T>
                      <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                        {t.note}
                      </T>
                    </View>
                  </Card>
                </Press>
              ))}
            </View>
            <Overview space={data} />
          </>
        )}
      </Body>
      {asTab ? <BottomNav active="Learn" /> : null}
    </Screen>
  );
}
