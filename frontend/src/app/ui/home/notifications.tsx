import { Pressable, StyleSheet, View } from 'react-native';

import api from '@/services/api';
import { when } from '@/ui/chat';
import { Empty, useAction, useLoad, Waiting } from '@/ui/data';
import { Icon, type IconName } from '@/ui/icons';
import { Body, Col, go, Header, Link, Row, Screen, T, Tile } from '@/ui/kit';
import { useLive, useLiveLink } from '@/ui/live';
import { R, type ScreenKey } from '@/ui/routes';
import { c } from '@/ui/theme';

type Item = {
  _id: string;
  kind: string;
  title: string;
  body: string;
  link?: { screen?: string; params?: Record<string, string> };
  read: boolean;
  createdAt: string;
};
const LOOK: Record<string, [IconName, string]> = {
  request: ['person', c.yellow],
  membership: ['building', c.green],
  notice: ['horn', c.coral],
  homework: ['pencil', c.purple],
  library: ['book', c.blue],
  exam: ['file', c.yellow],
  class: ['people', c.green],
  platform: ['shield', c.yellow],
};

/** Design 11: what happened that concerns the person, newest first. Pressing one opens the thing it is about. */
export default function NotificationsScreen() {
  const list = useLoad<{ items: Item[]; unread: number }>('/notifications');
  const { recount } = useLiveLink();
  const { run } = useAction();
  useLive('notification', () => void list.reload());

  const read = (ids?: string[]) =>
    run(async () => {
      await api.post('/notifications/read', { ids });
      recount();
      await list.reload();
    });
  const open = (n: Item) => {
    if (!n.read) void read([n._id]);
    const screen = n.link?.screen as ScreenKey | undefined;
    if (screen && R[screen]) go(screen, n.link?.params);
  };

  return (
    <Screen>
      <Header title="Notifications" right={list.data?.unread ? <Link title="Mark all read" onPress={() => void read()} /> : undefined} />
      <Body gap={4} left={12} right={16}>
        {!list.data ? (
          <Waiting error={list.error} retry={list.reload} />
        ) : !list.data.items.length ? (
          <View style={{ paddingHorizontal: 8 }}>
            <Empty icon="bell" title="Nothing yet" text="Notices, homework, exams and requests will show here." />
          </View>
        ) : (
          list.data.items.map((n) => {
            const [icon, bg] = LOOK[n.kind] ?? ['bell', c.white];
            return (
              <Pressable
                key={n._id}
                accessibilityRole="button"
                accessibilityLabel={`${n.title}${n.read ? '' : ', new'}`}
                onPress={() => open(n)}
                style={({ pressed }) => [s.row, !n.read && s.fresh, pressed && { backgroundColor: c.white }]}
              >
                <Tile size={44} bg={bg}>
                  <Icon name={icon} size={22} />
                </Tile>
                <Col flex gap={1} style={{ minWidth: 0 }}>
                  <T size={16} lh={21} w={n.read ? 600 : 800} lines={2}>
                    {n.title}
                  </T>
                  {n.body ? (
                    <T size={14} lh={19} w={500} color={c.soft} lines={2}>
                      {n.body}
                    </T>
                  ) : null}
                  <T size={12} lh={16} w={600} color={c.soft}>
                    {when(n.createdAt)}
                  </T>
                </Col>
                {n.read ? null : <View style={s.dot} />}
              </Pressable>
            );
          })
        )}
      </Body>
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 18 },
  fresh: { backgroundColor: 'rgba(255,255,255,0.6)' },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: c.ink, backgroundColor: c.coral },
});
