import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import api from '@/services/api';
import { type ChatRow, Face, Ticks, when } from '@/ui/chat';
import { Empty, Note, today, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm, Menu } from '@/ui/dialog';
import { Icon } from '@/ui/icons';
import { Body, BottomNav, Col, go, IconButton, Row, Screen, T, Tabs, TopBar } from '@/ui/kit';
import { useLive, useLiveLink } from '@/ui/live';
import { c } from '@/ui/theme';

const HOURS8 = () => new Date(Date.now() + 8 * 3_600_000).toISOString();
const WEEK = () => new Date(Date.now() + 7 * 86_400_000).toISOString();
/** The choices for how long a chat stays quiet. Shared with the chat's own screen. */
export const quietChoices = (pick: (until: string) => void) => [
  { title: 'For 8 hours', onPress: () => pick(HOURS8()) },
  { title: 'For a week', onPress: () => pick(WEEK()) },
  { title: 'Until I turn it back on', onPress: () => pick('always') },
];

/** Design 45: every chat and group, newest first. Requests from people outside one's institutions sit in their own tab. */
export default function InboxScreen() {
  const inbox = useLoad<{ chats: ChatRow[]; requests: ChatRow[] }>('/chat/conversations');
  const { recount } = useLiveLink();
  const [tab, setTab] = useState(0);
  const [held, setHeld] = useState<ChatRow | null>(null);
  const [quiet, setQuiet] = useState<ChatRow | null>(null);
  const [removing, setRemoving] = useState<ChatRow | null>(null);
  const { busy, error, run } = useAction();

  const refresh = () => void inbox.reload();
  useLive('chat:message', refresh);
  useLive('chat:conversation', refresh);
  useLive('chat:receipt', refresh);
  useLive('chat:update', refresh);
  useLive('presence', refresh);

  const act = (work: () => Promise<unknown>) =>
    run(async () => {
      await work();
      await inbox.reload();
      recount();
    });
  const mute = (row: ChatRow, until: string | null) => act(() => api.put(`/chat/conversations/${row._id}/mute`, { until }));

  const data = inbox.data;
  const requests = data?.requests ?? [];
  const showing = requests.length && tab === 1 ? requests : (data?.chats ?? []);

  return (
    <Screen>
      <TopBar
        eyebrow={today()}
        title="Messages"
        right={
          <Row gap={10}>
            <IconButton icon="gear" label="Chat settings" onPress={() => go('chatSettings')} />
            <IconButton icon="plus" label="New chat" bg={c.yellow} onPress={() => go('findPeople')} />
          </Row>
        }
      />
      <Body gap={10} left={12} right={16}>
        <Note bad text={error} />
        {!data ? (
          <Waiting error={inbox.error} retry={inbox.reload} />
        ) : (
          <>
            {requests.length ? (
              <View style={{ paddingHorizontal: 8 }}>
                <Tabs items={['Chats', `Requests (${requests.length})`]} initial={tab} onChange={setTab} />
              </View>
            ) : null}
            {!showing.length ? (
              <View style={{ paddingHorizontal: 8 }}>
                <Empty icon="chat" title="No chats yet" text="Start a chat or make a group." action="New chat" onPress={() => go('findPeople')} />
              </View>
            ) : null}
            <Col gap={2}>
              {showing.map((row) => (
                <Pressable
                  key={row._id}
                  accessibilityRole="button"
                  accessibilityLabel={`${row.name}${row.unread ? `, ${row.unread} new` : ''}`}
                  onPress={() => go('conversation', { id: row._id })}
                  onLongPress={() => setHeld(row)}
                  style={({ pressed }) => [s.row, pressed && { backgroundColor: c.white }]}
                >
                  <Face uri={row.avatar} name={row.name} size={54} online={row.other?.online} group={row.kind === 'group'} org={row.other?.org} />
                  <Col flex gap={2} style={{ minWidth: 0 }}>
                    <Row gap={8}>
                      <T size={18} lh={24} w={row.unread ? 800 : 700} lines={1} style={{ flex: 1 }}>
                        {row.name}
                      </T>
                      {row.last ? (
                        <T size={13} lh={18} w={row.unread ? 800 : 600} color={row.unread ? c.ink : c.soft}>
                          {when(row.last.at)}
                        </T>
                      ) : null}
                    </Row>
                    <Row gap={6}>
                      {row.last?.tick ? <Ticks tick={row.last.tick} /> : null}
                      <T size={15} lh={20} w={row.unread ? 700 : 500} color={row.unread ? c.ink : c.soft} lines={1} style={{ flex: 1 }}>
                        {row.last ? `${row.last.sender ? `${row.last.sender}: ` : ''}${row.last.text}` : ''}
                      </T>
                      {row.muted ? <Icon name="mute" size={16} color={c.soft} /> : null}
                      {row.unread ? (
                        <View style={[s.count, row.muted && { backgroundColor: c.white }]}>
                          <T size={12} lh={16} w={800}>
                            {row.unread > 99 ? '99+' : row.unread}
                          </T>
                        </View>
                      ) : null}
                    </Row>
                  </Col>
                </Pressable>
              ))}
            </Col>
          </>
        )}
      </Body>
      <BottomNav active="Messages" />

      <Menu
        open={!!held}
        title={held?.name}
        onClose={() => setHeld(null)}
        items={
          held
            ? [
                held.muted
                  ? { title: 'Unmute', icon: 'bell' as const, onPress: () => void mute(held, null) }
                  : { title: 'Mute', icon: 'mute' as const, onPress: () => setQuiet(held) },
                { title: 'Delete chat', icon: 'trash' as const, bad: true, onPress: () => setRemoving(held) },
              ]
            : []
        }
      />
      <Menu open={!!quiet} title="Mute" onClose={() => setQuiet(null)} items={quiet ? quietChoices((until) => void mute(quiet, until)) : []} />
      <Confirm
        open={!!removing}
        title={`Delete the chat with ${removing?.name}?`}
        text={removing?.kind === 'group' ? 'Its messages are removed for you. You stay in the group.' : 'Its messages are removed for you only.'}
        yes="Delete"
        bad
        busy={busy}
        onNo={() => setRemoving(null)}
        onYes={async () => {
          await act(() => api.delete(`/chat/conversations/${removing!._id}`));
          setRemoving(null);
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 18 },
  count: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: c.ink,
    backgroundColor: c.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
