import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useLoad, Waiting } from './data';
import type { StoredFile } from './files';
import { Icon } from './icons';
import { CheckMark } from './inputs';
import { Col, Field, Row, T } from './kit';
import { Avatar } from './pictures';
import type { SharedKind } from './share';
import { c } from './theme';

/* What the messaging screens share: the shapes the server sends, how times are written, ticks, and rows of people. */

/** org: an institution's own account, shown as the institution. */
export type Person = { _id: string; displayName: string; username: string; avatar?: string; org?: boolean };
export type Tick = 'sent' | 'delivered' | 'read';
export type ChatRow = {
  _id: string;
  kind: 'direct' | 'group';
  name: string;
  avatar: string;
  other: (Person & { online: boolean }) | null;
  members: number;
  last: { text: string; at: string; mine: boolean; system: boolean; sender: string; tick: Tick | null } | null;
  lastAt: string;
  unread: number;
  muted: boolean;
  request: 'in' | 'out' | null;
};
export type Member = Person & { role: 'owner' | 'admin' | 'member'; online: boolean };
export type Receipt = { userId: string; deliveredSeq: number; readSeq: number };
export type ChatDetail = {
  _id: string;
  kind: 'direct' | 'group';
  status: 'open' | 'request';
  name: string;
  avatar: string;
  description: string;
  onlyAdminsPost: boolean;
  other: (Person & { online: boolean; lastSeen: string | null }) | null;
  members: Member[];
  myRole: 'owner' | 'admin' | 'member';
  muted: boolean;
  mutedUntil: string | null;
  request: 'in' | 'out' | null;
  blockedByMe: boolean;
  /** False for a platform admin. */
  canBlock: boolean;
  /** why: admins, blocked, request, waiting, apart or unavailable. */
  send: { ok: boolean; why: string };
  seq: number;
  receipts: Receipt[];
};
export type Message = {
  _id: string;
  conversationId: string;
  seq: number;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  kind: 'text' | 'system';
  text: string;
  files: StoredFile[];
  /** Something of the app sent with it, to be copied. */
  shared?: { kind: SharedKind; title: string; line: string; by?: string } | null;
  deleted: boolean;
  edited: boolean;
  replyTo: { _id: string; senderId: string; senderName: string; text: string } | null;
  clientId: string | null;
  at: string;
  /** Only on this device: a message on its way, or one that could not be sent. */
  state?: 'sending' | 'failed';
};

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const DAY = 86_400_000;
export const clock = (iso: string) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
/** Today, Yesterday, a weekday within the week, otherwise the date. */
export const dayName = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  if (sameDay(d, now)) return 'Today';
  if (sameDay(d, new Date(now.getTime() - DAY))) return 'Yesterday';
  if (now.getTime() - d.getTime() < 6 * DAY) return d.toLocaleDateString('en-IN', { weekday: 'long' });
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
};
/** For a list: the time today, otherwise the day. */
export const when = (iso: string) => (sameDay(new Date(iso), new Date()) ? clock(iso) : dayName(iso));
export const lastSeen = (iso: string | null) =>
  iso ? `Last seen ${when(iso) === clock(iso) ? `at ${clock(iso)}` : `${dayName(iso)}, ${clock(iso)}`}` : '';
/** How long a message can still be changed, as on the server. */
export const EDIT_MS = 15 * 60_000;
export const UNSEND_MS = 24 * 3_600_000;

/** One tick: sent. Two: on their device. Two blue: seen. A clock while it is on its way. */
export function Ticks({ tick, size = 16 }: { tick: Tick | 'sending' | 'failed'; size?: number }) {
  if (tick === 'sending') return <Icon name="clock" size={size - 2} color={c.soft} />;
  if (tick === 'failed') return <Icon name="alert" size={size} color={c.bad} />;
  const color = tick === 'read' ? c.link : c.soft;
  return (
    <View
      accessibilityLabel={tick === 'read' ? 'Seen' : tick === 'delivered' ? 'Delivered' : 'Sent'}
      style={{ flexDirection: 'row', width: tick === 'sent' ? size : size + 6, height: size }}
    >
      <Icon name="check" size={size} stroke={2.75} color={color} />
      {tick === 'sent' ? null : (
        <View style={{ position: 'absolute', left: 6 }}>
          <Icon name="check" size={size} stroke={2.75} color={color} />
        </View>
      )}
    </View>
  );
}

/** How far my message has got, from where everyone else is. */
export const tickOf = (seq: number, receipts: Receipt[]): Tick =>
  !receipts.length ? 'sent' : receipts.every((r) => r.readSeq >= seq) ? 'read' : receipts.every((r) => r.deliveredSeq >= seq) ? 'delivered' : 'sent';

/** A picture with a green dot when the person is online. */
export function Face({
  uri,
  name,
  size = 50,
  online,
  group,
  org,
}: {
  uri?: string;
  name: string;
  size?: number;
  online?: boolean;
  group?: boolean;
  org?: boolean;
}) {
  return (
    <View>
      <Avatar uri={uri} name={name} size={size} square={group || org} bg={group ? c.purple : org ? c.green : c.blue} />
      {online ? <View style={[s.dot, { right: 0, bottom: 0 }]} /> : null}
    </View>
  );
}

export function PersonRow({
  person,
  title,
  note,
  right,
  online,
  onPress,
  onLongPress,
}: {
  person: Person;
  /** Shown in place of the name. */
  title?: string;
  note?: string;
  right?: React.ReactNode;
  online?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={person.displayName}
      disabled={!onPress && !onLongPress}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: c.white }]}
    >
      <Face uri={person.avatar} name={person.displayName} size={46} online={online} org={person.org} />
      <Col flex style={{ minWidth: 0 }}>
        <T size={17} lh={22} w={700} lines={1}>
          {title ?? person.displayName}
        </T>
        <T size={14} lh={18} w={600} color={c.soft} lines={1}>
          {note ?? (person.username ? `@${person.username}` : '')}
        </T>
      </Col>
      {right}
    </Pressable>
  );
}

/**
 * People to choose from: those of the person's institutions, searched by name; another adult by their whole username.
 * With `picked` it is a list of check marks; without it, pressing a person calls `onOpen`.
 */
export function PeoplePicker({
  picked,
  onPick,
  onOpen,
  without = [],
  onlyKnown,
  top,
}: {
  picked?: string[];
  onPick?: (ids: string[]) => void;
  onOpen?: (p: Person) => void;
  without?: string[];
  onlyKnown?: boolean;
  top?: React.ReactNode;
}) {
  const [q, setQ] = useState('');
  const found = useLoad<(Person & { known: boolean })[]>(`/chat/people?q=${encodeURIComponent(q.trim())}`);
  const [seen, setSeen] = useState<(Person & { known: boolean })[]>([]);
  // What was found last stays on screen while the next search runs.
  if (found.data && found.data !== seen) setSeen(found.data);
  const list = seen.filter((p) => !without.includes(p._id) && (!onlyKnown || p.known));
  const press = (p: Person) => {
    if (!picked) return onOpen?.(p);
    onPick?.(picked.includes(p._id) ? picked.filter((id) => id !== p._id) : [...picked, p._id]);
  };
  const rows = (people: typeof list) =>
    people.map((p) => (
      <PersonRow key={p._id} person={p} onPress={() => press(p)} right={picked ? <CheckMark on={picked.includes(p._id)} /> : undefined} />
    ));
  const near = list.filter((p) => p.known);
  const far = list.filter((p) => !p.known);
  return (
    <Col gap={12}>
      <Field
        label="Search"
        icon="search"
        placeholder={onlyKnown ? 'Name' : 'Name or username'}
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={setQ}
      />
      {q.trim() ? null : top}
      {!found.data && !seen.length ? <Waiting error={found.error} retry={found.reload} /> : null}
      <Col gap={2}>{rows(near)}</Col>
      {far.length ? (
        <Col gap={2}>
          <T size={14} lh={18} w={700} color={c.soft} style={{ paddingHorizontal: 8 }}>
            Not in your institutions
          </T>
          {rows(far)}
        </Col>
      ) : null}
      {found.data && !list.length ? (
        <Row style={{ justifyContent: 'center', paddingVertical: 24 }}>
          <T w={600} color={c.soft}>
            Nobody found
          </T>
        </Row>
      ) : null}
    </Col>
  );
}

const s = StyleSheet.create({
  dot: { position: 'absolute', width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: c.ink, backgroundColor: c.green },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 16 },
});
