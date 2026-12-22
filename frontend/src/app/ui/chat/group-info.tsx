import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { type ChatDetail, Face, lastSeen, type Member, PersonRow } from '@/ui/chat';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm, Menu } from '@/ui/dialog';
import { sendForm } from '@/ui/files';
import { back, Body, Button, Card, Col, Field, go, Header, MenuRow, Row, Screen, T, Tag, Toggle } from '@/ui/kit';
import { useLive } from '@/ui/live';
import { pickPicture } from '@/ui/pictures';
import { AddRow, Heading } from '@/ui/space/shared';
import { c } from '@/ui/theme';

import { openChatWith } from './find';
import { quietChoices } from '@/ui/chat-list';

const ROLE = { owner: 'Owner', admin: 'Admin', member: '' };

/** Design 49: about a group (its people and, for admins, its settings) or about the person of a direct chat. */
export default function GroupInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useAuth().user?._id;
  const detail = useLoad<ChatDetail>(`/chat/conversations/${id}`);
  const [held, setHeld] = useState<Member | null>(null);
  const [quiet, setQuiet] = useState(false);
  const [asking, setAsking] = useState<null | 'leave' | 'delete' | 'block' | Member>(null);
  const [name, setName] = useState<string | null>(null);
  const [description, setDescription] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  useLive('chat:conversation', (p) => p?.conversationId === id && !p.gone && void detail.reload());
  useLive('chat:message', (p) => p?.conversationId === id && p.message?.kind === 'system' && void detail.reload());

  const d = detail.data;
  if (!d) {
    return (
      <Screen>
        <Header title="" />
        <Body>
          <Waiting error={detail.error} retry={detail.reload} />
        </Body>
      </Screen>
    );
  }
  const group = d.kind === 'group';
  const admin = group && d.myRole !== 'member';
  const owner = group && d.myRole === 'owner';
  const path = `/chat/conversations/${id}`;
  const act = (work: () => Promise<unknown>) =>
    run(async () => {
      await work();
      await detail.reload();
    });
  /** Leaves the two chat screens: this one and the conversation under it. */
  const away = () => {
    back();
    back();
  };
  const changed = (name !== null && name.trim() !== d.name) || (description !== null && description.trim() !== d.description);
  const picture = () =>
    run(async () => {
      const picked = await pickPicture();
      if (!picked) return;
      await sendForm('patch', path, {}, [{ field: 'avatar', file: { ...picked, size: 0 } }]);
      await detail.reload();
    });

  const memberMenu = (m: Member) => [
    { title: 'Message', icon: 'chat' as const, onPress: () => void run(() => openChatWith(m._id)) },
    { title: 'Report', icon: 'flag' as const, onPress: () => go('report', { kind: 'user', id: m._id, name: m.displayName }) },
    ...(owner && m.role !== 'owner'
      ? [
          m.role === 'admin'
            ? {
                title: 'Remove as admin',
                icon: 'shield' as const,
                onPress: () => void act(() => api.patch(`${path}/members/${m._id}`, { role: 'member' })),
              }
            : {
                title: 'Make admin',
                icon: 'shield' as const,
                onPress: () => void act(() => api.patch(`${path}/members/${m._id}`, { role: 'admin' })),
              },
        ]
      : []),
    ...((owner && m.role !== 'owner') || (admin && m.role === 'member')
      ? [{ title: 'Remove from group', icon: 'exit' as const, bad: true, onPress: () => setAsking(m) }]
      : []),
  ];

  const question =
    asking === 'leave'
      ? { title: `Leave ${d.name}?`, text: '', yes: 'Leave', work: () => api.delete(`${path}/members/${me}`), then: away }
      : asking === 'delete'
        ? { title: 'Delete this chat?', text: 'Its messages are removed for you only.', yes: 'Delete', work: () => api.delete(path), then: away }
        : asking === 'block'
          ? {
              title: `Block ${d.name}?`,
              text: 'They will not be able to message you.',
              yes: 'Block',
              work: () => api.put(`/chat/blocks/${d.other!._id}`),
              then: () => void detail.reload(),
            }
          : asking
            ? {
                title: `Remove ${asking.displayName}?`,
                text: '',
                yes: 'Remove',
                work: () => api.delete(`${path}/members/${(asking as Member)._id}`),
                then: () => void detail.reload(),
              }
            : null;

  return (
    <Screen>
      <Header title={group ? 'Group' : 'Chat'} />
      <Body gap={14}>
        <Note bad text={error} />
        <Card bg={group ? c.purple : c.blue} lift={4} pad={[18, 16]} gap={10} style={{ alignItems: 'center' }}>
          <Pressable
            accessibilityRole={admin ? 'button' : undefined}
            accessibilityLabel={admin ? 'Change the picture' : undefined}
            disabled={!admin || busy}
            onPress={picture}
          >
            <Face uri={d.avatar} name={d.name} size={92} group={group} org={d.other?.org} online={d.other?.online} />
          </Pressable>
          <Col gap={2} style={{ alignItems: 'center' }}>
            <T size={24} lh={30} w={800} heading center>
              {d.name}
            </T>
            <T size={15} lh={20} w={600} center>
              {group ? `${d.members.length} members` : d.other?.username ? `@${d.other.username}` : ''}
            </T>
            {!group && (d.other?.online || d.other?.lastSeen) ? (
              <T size={14} lh={18} w={600} center>
                {d.other.online ? 'Online' : lastSeen(d.other.lastSeen)}
              </T>
            ) : null}
            {!group && d.other?._id && !d.canBlock ? <Tag title="Mindoviaa admin" bg={c.yellow} /> : null}
          </Col>
          {group && d.description && !admin ? (
            <T size={15} lh={21} w={500} center>
              {d.description}
            </T>
          ) : null}
          {admin && d.avatar ? (
            <Button title="Remove picture" height={40} off={busy} onPress={() => void act(() => api.patch(path, { removeAvatar: true }))} />
          ) : null}
        </Card>

        {admin ? (
          <Col gap={10}>
            <Field label="Group name" initial={d.name} maxLength={60} onChangeText={setName} />
            <Field
              label="About"
              initial={d.description}
              placeholder="What the group is for"
              maxLength={500}
              multiline
              onChangeText={setDescription}
            />
            {changed ? (
              <Button
                title="Save"
                bg={c.yellow}
                off={busy || (name !== null && name.trim().length < 2)}
                onPress={() =>
                  act(async () => {
                    await api.patch(path, { name: name ?? undefined, description: description ?? undefined });
                    setName(null);
                    setDescription(null);
                  })
                }
              />
            ) : null}
            <Card pad={[12, 16]}>
              <Row gap={12}>
                <T size={16} w={700} style={{ flex: 1 }}>
                  Only admins can send messages
                </T>
                <Toggle
                  key={String(d.onlyAdminsPost)}
                  label="Only admins can send messages"
                  initial={d.onlyAdminsPost}
                  onChange={(on) => void act(() => api.patch(path, { onlyAdminsPost: on }))}
                />
              </Row>
            </Card>
          </Col>
        ) : null}

        {d.muted ? (
          <MenuRow icon="bell" bg={c.yellow} title="Unmute" onPress={() => void act(() => api.put(`${path}/mute`, { until: null }))} />
        ) : (
          <MenuRow icon="mute" bg={c.yellow} title="Mute" onPress={() => setQuiet(true)} />
        )}

        {group ? (
          <>
            <Heading title="Members" />
            {admin ? <AddRow title="Add people" onPress={() => go('createGroup', { id })} /> : null}
            <Col gap={2}>
              {d.members.map((m) => (
                <PersonRow
                  key={m._id}
                  person={m}
                  title={m._id === me ? 'You' : undefined}
                  online={m.online && m._id !== me}
                  right={ROLE[m.role] ? <Tag title={ROLE[m.role]} bg={m.role === 'owner' ? c.yellow : c.green} /> : undefined}
                  onPress={m._id === me ? undefined : () => setHeld(m)}
                />
              ))}
            </Col>
            <View style={{ marginTop: 6 }}>
              <Button title="Leave group" icon="exit" bg={c.coral} off={busy} onPress={() => setAsking('leave')} />
            </View>
          </>
        ) : (
          <>
            {!d.canBlock ? null : d.blockedByMe ? (
              <MenuRow icon="block" bg={c.green} title="Unblock" onPress={() => void act(() => api.delete(`/chat/blocks/${d.other!._id}`))} />
            ) : (
              <MenuRow icon="block" bg={c.coral} title="Block" onPress={() => setAsking('block')} />
            )}
            <MenuRow icon="flag" bg={c.coral} title="Report" onPress={() => go('report', { kind: 'user', id: d.other!._id, name: d.name })} />
            <MenuRow icon="trash" bg={c.coral} title="Delete chat" onPress={() => setAsking('delete')} />
          </>
        )}
      </Body>

      <Menu open={!!held} title={held?.displayName} onClose={() => setHeld(null)} items={held ? memberMenu(held) : []} />
      <Menu
        open={quiet}
        title="Mute"
        onClose={() => setQuiet(false)}
        items={quietChoices((until) => void act(() => api.put(`${path}/mute`, { until })))}
      />
      <Confirm
        open={!!question}
        title={question?.title ?? ''}
        text={question?.text || undefined}
        yes={question?.yes}
        bad
        busy={busy}
        onNo={() => setAsking(null)}
        onYes={async () => {
          const q = question!;
          const done = await run(q.work);
          setAsking(null);
          if (done) q.then();
        }}
      />
    </Screen>
  );
}
