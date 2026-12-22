import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import api from '@/services/api';

import { type ChatRow, Face, Ticks, when } from './chat';
import { Empty, Note, useAction, Waiting } from './data';
import { Confirm, Menu } from './dialog';
import { Icon } from './icons';
import { Col, go, Row, T } from './kit';
import { useLive, useLiveLink } from './live';
import { c } from './theme';
import { RightClick } from './wide';

const HOURS8 = () => new Date(Date.now() + 8 * 3_600_000).toISOString();
const WEEK = () => new Date(Date.now() + 7 * 86_400_000).toISOString();
/** The choices for how long a chat stays quiet. Shared with the chat's own screen. */
export const quietChoices = (pick: (until: string) => void) => [
  { title: 'For 8 hours', onPress: () => pick(HOURS8()) },
  { title: 'For a week', onPress: () => pick(WEEK()) },
  { title: 'Until I turn it back on', onPress: () => pick('always') },
];

/** Every chat and group, newest first, kept up to date. Holding one (or the right mouse button) offers to mute or delete it. `open` is the one being read beside the list. */
export function ChatList({
  inbox,
  open,
  onOpen,
}: {
  inbox: { data?: { chats: ChatRow[] }; error?: string; reload: () => Promise<void> };
  open?: string;
  onOpen: (id: string) => void;
}) {
  const { recount } = useLiveLink();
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
  const showing = data?.chats ?? [];

  return (
    <>
      <Note bad text={error} />
      {!data ? (
        <Waiting error={inbox.error} retry={inbox.reload} />
      ) : (
        <>
          {!showing.length ? (
            <View style={{ paddingHorizontal: 8 }}>
              <Empty icon="chat" title="No chats yet" text="Start a chat or make a group." action="New chat" onPress={() => go('findPeople')} />
            </View>
          ) : null}
          <Col gap={8}>
            {showing.map((row) => (
              <RightClick key={row._id} on={() => setHeld(row)}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${row.name}${row.unread ? `, ${row.unread} new` : ''}`}
                  onPress={() => onOpen(row._id)}
                  onLongPress={() => setHeld(row)}
                  style={(now) => [
                    s.row,
                    row.unread ? s.unread : null,
                    (now.pressed || (now as { hovered?: boolean }).hovered) && s.pressed,
                    row._id === open && s.open,
                  ]}
                  accessibilityState={{ selected: row._id === open }}
                >
                  <Face uri={row.avatar} name={row.name} size={52} online={row.other?.online} group={row.kind === 'group'} org={row.other?.org} />
                  <Col flex gap={3} style={{ minWidth: 0 }}>
                    <Row gap={8} style={{ alignItems: 'baseline' }}>
                      <T size={17} lh={22} w={row.unread ? 800 : 700} lines={1} style={{ flex: 1 }}>
                        {row.name}
                      </T>
                      {row.last ? (
                        <T size={12} lh={16} w={row.unread ? 800 : 600} color={row.unread ? c.ink : c.soft}>
                          {when(row.last.at)}
                        </T>
                      ) : null}
                    </Row>
                    <Row gap={6} style={{ alignItems: 'center' }}>
                      {row.last?.tick ? <Ticks tick={row.last.tick} /> : null}
                      <T size={15} lh={20} w={row.unread ? 600 : 500} color={row.unread ? c.ink : c.soft} lines={1} style={{ flex: 1 }}>
                        {row.request === 'in' ? 'Wants to chat with you' : row.last ? `${row.last.sender ? `${row.last.sender}: ` : ''}${row.last.text}` : ''}
                      </T>
                      {row.muted ? <Icon name="mute" size={15} color={c.soft} /> : null}
                      {row.unread ? (
                        <View style={[s.count, row.muted && s.countMuted]}>
                          <T size={11} lh={14} w={800}>
                            {row.unread > 99 ? '99+' : row.unread}
                          </T>
                        </View>
                      ) : null}
                    </Row>
                  </Col>
                </Pressable>
              </RightClick>
            ))}
          </Col>
        </>
      )}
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
    </>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(26,26,26,0.18)',
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  unread: {
    borderColor: c.ink,
    backgroundColor: '#FFF8D6',
  },
  pressed: {
    backgroundColor: '#FFFDF5',
    borderColor: 'rgba(26,26,26,0.35)',
  },
  open: {
    borderColor: c.ink,
    backgroundColor: '#FFE89E',
  },
  count: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: c.yellow,
    borderWidth: 1.5,
    borderColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countMuted: { backgroundColor: '#ECEAE2', borderColor: 'rgba(26,26,26,0.3)' },
});
