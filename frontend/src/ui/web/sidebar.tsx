import { router, useGlobalSearchParams, usePathname, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { isAdmin, type Membership, TINTS, useLoadAlways } from '@/ui/data';
import { Icon, type IconName } from '@/ui/icons';
import { go, T } from '@/ui/kit';
import { Logo } from '@/ui/logo';
import { useCounts, useLiveLink } from '@/ui/live';
import { Avatar } from '@/ui/pictures';
import { homeFor, R, type ScreenKey } from '@/ui/routes';
import { isShut, type Space } from '@/ui/space/shared';
import { partLink, tilesOf } from '@/ui/space/tiles';
import { c } from '@/ui/theme';
import { mark } from '@/ui/wide';

/** Screens whose `id` is the institution. The others inside one (a class, a piece of homework) have an id of their own. */
const OF_PLACE: string[] = [
  R.space, R.spaceSection, R.institutionStatus, R.spaceMember, R.spaceRoles, R.spaceSettings, R.shareResource, R.createHomework, R.attendanceRecord, R.studentFees, R.payFee,
];
/** The section a screen belongs to, so that its line stays marked while one is deeper inside. */
const SECTION: Record<string, string> = {
  [R.classDetail]: 'Classes', [R.lecture]: 'Library', [R.shareResource]: 'Library', [R.homework]: 'Homework', [R.createHomework]: 'Homework', [R.checkHomework]: 'Homework',
  [R.attendanceSheet]: 'Attendance', [R.attendanceReport]: 'Attendance', [R.attendanceRecord]: 'Attendance', [R.classFees]: 'Fees', [R.feePlan]: 'Fees', [R.studentFees]: 'Fees',
  [R.payFee]: 'Fees', [R.feeReceipt]: 'Fees', [R.spaceMember]: 'People', [R.institutionStatus]: 'About',
};
const inside = (path: string) => path === R.space || path.startsWith(`${R.space}/`) || path.startsWith('/ui/exam/');

/** The institution one is in. Deeper screens do not say it, so the last one is kept until one goes elsewhere. */
function usePlace(path: string, id?: string) {
  const named = id && OF_PLACE.includes(path) ? id : undefined;
  const [last, setLast] = useState<string>();
  const now = named ?? (inside(path) ? last : undefined);
  if (now !== last) setLast(now);
  return now;
}

type Line = { key: ScreenKey; title: string; icon: IconName; also?: ScreenKey[]; count?: number };

/** The menu at the left of a wide window. It takes the place of the tabs at the bottom of a phone. */
export function Sidebar() {
  const path = usePathname();
  const params = useGlobalSearchParams<{ id?: string; part?: string }>();
  const { user } = useAuth();
  const counts = useCounts();
  const { reconnects } = useLiveLink();
  const role = user?.globalRole;
  const admin = role === 'Platform Admin';
  const runs = role === 'Institution Admin';
  const again = `${path}${reconnects}`;
  const places = useLoadAlways<Membership[]>(admin ? null : '/institutions/memberships', again);
  const joined = places.data?.filter((m) => m.state === 'member') ?? [];
  const own = runs ? joined.find((m) => isAdmin(m.role))?.institution._id : undefined;
  const place = usePlace(path, typeof params.id === 'string' ? params.id : undefined) ?? own;
  const { data: space } = useLoadAlways<Space>(place && joined.some((m) => m.institution._id === place) ? `/learning/space/${place}` : null, again);

  const home = homeFor(role);
  const lines: Line[] = admin
    ? [
      { key: 'adminOverview', title: 'Home', icon: 'home' },
      { key: 'learn', title: 'Space', icon: 'grid', also: ['personal', 'library', 'saved', 'savedItem', 'myExams', 'practice', 'revision', 'progress', 'session', 'space', 'spaceSection', 'institutionStatus', 'classDetail', 'lecture', 'homework', 'checkHomework', 'spaceMember', 'attendanceSheet', 'attendanceReport', 'attendanceRecord', 'classFees', 'studentFees', 'feeReceipt'] },
      { key: 'adminUsers', title: 'Users', icon: 'people', also: ['adminUser'] },
      { key: 'adminInstitutions', title: 'Institutions', icon: 'building', also: ['adminInstitution'] },
      { key: 'adminExams', title: 'Exams', icon: 'file' },
      { key: 'adminModeration', title: 'Moderation', icon: 'flag' },
      { key: 'adminErrors', title: 'Error reports', icon: 'alert' },
      { key: 'adminActivity', title: 'Activity', icon: 'clock' },
      { key: 'adminSettings', title: 'Platform settings', icon: 'gear', also: ['adminAnnounce'] },
    ]
    : [{ key: home, title: 'Home', icon: 'home' }];
  const learning: Line[] = [
    { key: 'learn', title: 'Learn', icon: 'book', also: ['personal', 'library', 'saved', 'savedItem', 'joinCode', 'createInstitution'] },
    { key: 'myExams', title: 'My exams', icon: 'file', also: place ? [] : ['createExam', 'importPaper', 'reviewImport', 'editExam', 'editQuestion', 'publish', 'instructions', 'result', 'solutions', 'attempts', 'answerKey', 'analysis', 'submissions', 'evaluate', 'allowance'] },
    { key: 'practice', title: 'Practice', icon: 'target', also: ['session'] },
    { key: 'revision', title: 'Revision', icon: 'bookmark' },
    { key: 'progress', title: 'Progress', icon: 'chart' },
  ];
  const talking: Line[] = [
    { key: 'inbox', title: 'Messages', icon: 'chat', also: ['conversation', 'findPeople', 'createGroup', 'groupInfo', 'chatSettings'], count: counts.chats + counts.requests },
    { key: 'notifications', title: 'Notifications', icon: 'bell', count: counts.notifications },
  ];
  const on = (l: Line) => path === R[l.key] || !!l.also?.some((k) => path === R[k]);
  const row = (l: Line) => <Item key={l.key} icon={l.icon} title={l.title} on={on(l)} count={l.count} onPress={() => path !== R[l.key] && go(l.key)} />;

  const part = path === R.spaceSection ? params.part : SECTION[path];
  const parts = (s: Space) => (
    <View style={s_.parts}>
      <Item icon="grid" title="Overview" small on={path === R.space} onPress={() => path !== R.space && (runs ? go('space') : go('space', { id: s._id }))} />
      {tilesOf(s)
        .filter((t) => !isShut(s) || t.title === 'About')
        .map((t) => (
          <Item key={t.title} icon={t.icon} title={t.title} small on={part === t.title} tag={t.badge} onPress={() => go(...partLink(s._id, t.title))} />
        ))}
    </View>
  );

  return (
    <View style={s_.bar} role="navigation" {...mark('sidebar')}>
      <Pressable accessibilityRole="button" accessibilityLabel="Mindovia, home" onPress={() => path !== R[home] && go(home)} style={s_.brand}>
        <Logo size={46} />
        <T size={25} lh={30} w={800}>
          Mindovia
        </T>
      </Pressable>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={s_.list}>
        {lines.map(row)}
        {admin || runs ? null : learning.map(row)}
        {talking.map(row)}
        {joined.length ? (
          <T size={13} lh={18} w={700} color={c.soft} style={s_.head}>
            {runs ? 'Your institution' : 'Your institutions'}
          </T>
        ) : null}
        {runs && space
          ? parts(space)
          : runs
            ? null
            : joined.map((m, i) => {
              const at = m.institution._id === place;
              return (
                <View key={m.institution._id}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: at }}
                    onPress={() => !(at && path === R.space) && go('space', { id: m.institution._id })}
                    style={(now) => [s_.item, (now as { hovered?: boolean }).hovered && s_.hover]}
                  >
                    <Avatar uri={m.institution.logo} name={m.institution.name} size={30} bg={TINTS[i % TINTS.length]} square />
                    <T size={16} lh={21} w={at ? 800 : 600} lines={1} style={{ flex: 1 }}>
                      {m.institution.name}
                    </T>
                    <Icon name={at ? 'down' : 'chevron'} size={16} stroke={2.5} color={c.soft} />
                  </Pressable>
                  {at && space ? parts(space) : null}
                </View>
              );
            })}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Profile"
        onPress={() => path !== R.profile && go('profile')}
        style={(now) => [s_.me, (path.startsWith(R.profile) || (now as { hovered?: boolean }).hovered) && s_.hover]}
      >
        <Avatar uri={user?.avatar} name={user?.displayName} size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={16} lh={20} w={700} lines={1}>
            {user?.displayName}
          </T>
          <T size={13} lh={17} w={600} color={c.soft} lines={1}>
            {`@${user?.username ?? ''}`}
          </T>
        </View>
        <Icon name="gear" size={20} color={c.soft} />
      </Pressable>
    </View>
  );
}

function Item({ icon, title, on, small, count, tag, onPress }: { icon: IconName; title: string; on?: boolean; small?: boolean; count?: number; tag?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: on }}
      accessibilityLabel={count ? `${title}, ${count} new` : tag ? `${title}, ${tag}` : title}
      onPress={onPress}
      style={(now) => [s_.item, small && s_.small, (now as { hovered?: boolean }).hovered && s_.hover, on && s_.on]}
    >
      <Icon name={icon} size={small ? 17 : 20} stroke={on ? 2.5 : 2.25} color={on ? c.ink : c.soft} />
      <T size={small ? 15 : 16} lh={21} w={on ? 800 : 600} lines={1} style={{ flex: 1 }}>
        {title}
      </T>
      {count ? (
        <View style={s_.count}>
          <T size={12} lh={16} w={800}>
            {count > 99 ? '99+' : count}
          </T>
        </View>
      ) : tag ? (
        <View style={s_.dot} />
      ) : null}
    </Pressable>
  );
}

/** Opens a chat beside the list. From one chat to the next it takes its place, so Back does not go through all of them. */
export const openChat = (path: string, id: string) =>
  path === R.conversation ? router.replace({ pathname: R.conversation, params: { id } } as Href) : go('conversation', { id });

const s_ = StyleSheet.create({
  bar: { width: 256, backgroundColor: c.white, borderRightWidth: 2.5, borderColor: c.ink },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 14 },
  list: { paddingHorizontal: 10, paddingBottom: 16, gap: 2 },
  head: { paddingHorizontal: 10, paddingTop: 16, paddingBottom: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 40, paddingHorizontal: 10, borderRadius: 12, borderWidth: 2, borderColor: 'transparent' },
  small: { minHeight: 34, gap: 9 },
  hover: { backgroundColor: c.cream },
  on: { backgroundColor: c.yellow, borderColor: c.ink },
  parts: { marginLeft: 22, marginTop: 2, marginBottom: 6, paddingLeft: 8, gap: 1, borderLeftWidth: 2, borderColor: c.line },
  count: { minWidth: 22, height: 20, paddingHorizontal: 5, borderRadius: 10, borderWidth: 2, borderColor: c.ink, backgroundColor: c.coral, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: c.ink, backgroundColor: c.coral },
  me: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: 2.5, borderColor: c.ink },
});
