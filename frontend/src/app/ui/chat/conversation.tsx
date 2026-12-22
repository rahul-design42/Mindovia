import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/context/AuthContext';
import api, { errorText } from '@/services/api';
import { type ChatDetail, clock, dayName, EDIT_MS, Face, lastSeen, type Message, type Receipt, tickOf, Ticks, UNSEND_MS } from '@/ui/chat';
import { Note, useAction, useFresh, useLoad, Waiting } from '@/ui/data';
import { Confirm, Menu } from '@/ui/dialog';
import { FileRow, openLink, pickFile, type PickedFile, sendForm } from '@/ui/files';
import { Icon } from '@/ui/icons';
import { useKeyboardOpen } from '@/ui/keyboard';
import { back, Button, Col, go, IconButton, Row, Screen, T } from '@/ui/kit';
import { useLive, useLiveLink } from '@/ui/live';
import { c, font } from '@/ui/theme';
import { SharedCard, SharePicker, type Shareable } from '@/ui/share';
import { mark, RightClick, useWide } from '@/ui/wide';

const PAGE = 40;
const MOST_FILES = 5;
/** Messages in order: by their number; ones still on their way come last, in the order they were written. */
const order = (a: Message, b: Message) => Number(!!a.state) - Number(!!b.state) || a.seq - b.seq || a.at.localeCompare(b.at);
/** Adds or replaces a message. One sent from here replaces its placeholder, matched by `clientId`. */
const put = (list: Message[], m: Message) => [...list.filter((x) => x._id !== m._id && !(m.clientId && x.clientId === m.clientId)), m].sort(order);
const sameDay = (a: string, b: string) => new Date(a).toDateString() === new Date(b).toDateString();

type Draft = { text: string; files: PickedFile[]; replyTo: Message | null; share?: Shareable };

/** Design 46: one chat or group. Messages arrive live; what is written here is saved by the server and then shown to everyone. */
export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Another chat is another screen: nothing of the last one stays.
  return <Conversation key={id} id={id} />;
}

function Conversation({ id }: { id: string }) {
  const wide = useWide();
  const me = useAuth().user?._id ?? '';
  const detail = useLoad<ChatDetail>(`/chat/conversations/${id}`);
  const { send: emit, reconnects } = useLiveLink();
  const { bottom } = useSafeAreaInsets();
  const typingNow = useKeyboardOpen();

  const [messages, setMessages] = useState<Message[] | null>(null);
  const [more, setMore] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [text, setText] = useState('');
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [held, setHeld] = useState<Message | null>(null);
  const [typers, setTypers] = useState<Record<string, string>>({});
  const [away, setAway] = useState(false);
  const [tall, setTall] = useState(22);
  const [blocking, setBlocking] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { busy, error, setError, run } = useAction();

  const list = useRef<FlatList<Message>>(null);
  const input = useRef<TextInput>(null);
  const drafts = useRef(new Map<string, Draft>());
  const loadingOlder = useRef(false);
  const typed = useRef({ at: 0, off: undefined as ReturnType<typeof setTimeout> | undefined });
  const typerTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const d = detail.data;
  useEffect(() => {
    if (d) setReceipts(d.receipts);
  }, [d]);

  /* ---------- loading ---------- */

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/chat/conversations/${id}/messages?limit=${PAGE}`);
      // Anything still on its way from here is kept.
      setMessages((old) => [...(res.data.data.messages as Message[]), ...(old ?? []).filter((m) => m.state)].sort(order));
      setMore(res.data.data.more);
      setLoadError('');
    } catch (e) {
      setLoadError(errorText(e));
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);
  useFresh(load);
  // The connection came back: fetch what was missed.
  useEffect(() => {
    if (reconnects) {
      void load();
      void detail.reload();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reconnects]);

  const older = async () => {
    const first = messages?.find((m) => !m.state);
    if (!more || !first || loadingOlder.current) return;
    loadingOlder.current = true;
    try {
      const res = await api.get(`/chat/conversations/${id}/messages?limit=${PAGE}&before=${first.seq}`);
      setMessages((old) => [...(res.data.data.messages as Message[]), ...(old ?? [])].sort(order));
      setMore(res.data.data.more);
    } catch {
      // Tried again the next time the top is reached.
    } finally {
      loadingOlder.current = false;
    }
  };

  // Having the chat open is having read it.
  const newest = messages?.reduce((top, m) => (m.state ? top : Math.max(top, m.seq)), 0) ?? 0;
  useEffect(() => {
    if (newest) api.post(`/chat/conversations/${id}/read`, { seq: newest }).catch(() => {});
  }, [id, newest]);

  /* ---------- live ---------- */

  const here = (p: any) => p?.conversationId === id;
  useLive('chat:message', (p) => {
    if (!here(p)) return;
    setMessages((old) => put(old ?? [], p.message));
    setTypers(({ [p.message.senderId]: _gone, ...rest }) => rest);
    if (p.message.kind === 'system') void detail.reload();
  });
  useLive('chat:update', (p) => {
    if (!here(p)) return;
    if (p.removed) setMessages((old) => (old ?? []).filter((m) => m._id !== p.removed));
    else setMessages((old) => (old ?? []).map((m) => (m._id === p.message._id ? p.message : m)));
  });
  useLive('chat:receipt', (p) => {
    if (!here(p) || p.userId === me) return;
    setReceipts((old) =>
      old.map((r) =>
        r.userId === p.userId ? { ...r, readSeq: Math.max(r.readSeq, p.readSeq), deliveredSeq: Math.max(r.deliveredSeq, p.deliveredSeq) } : r,
      ),
    );
  });
  useLive('chat:typing', (p) => {
    if (!here(p)) return;
    clearTimeout(typerTimers.current[p.userId]);
    setTypers(({ [p.userId]: _gone, ...rest }) => (p.on ? { ...rest, [p.userId]: p.name } : rest));
    // If the "stopped" never arrives, it ends by itself.
    if (p.on) typerTimers.current[p.userId] = setTimeout(() => setTypers(({ [p.userId]: _gone, ...rest }) => rest), 6000);
  });
  useLive('chat:conversation', (p) => {
    if (!here(p)) return;
    if (p.gone) back();
    else void detail.reload();
  });
  useLive('presence', (p) => {
    if (d?.other && p.userId === d.other._id) void detail.reload();
  });
  useEffect(
    () => () => {
      Object.values(typerTimers.current).forEach(clearTimeout);
      clearTimeout(typed.current.off);
    },
    [],
  );

  /* ---------- writing ---------- */

  const stopTyping = () => {
    clearTimeout(typed.current.off);
    if (typed.current.at) emit('typing', { conversationId: id, on: false });
    typed.current.at = 0;
  };
  const write = (value: string) => {
    setText(value);
    if (editing || !value) return value ? undefined : stopTyping();
    // Said again every few seconds while the person keeps writing, and taken back when they pause.
    if (Date.now() - typed.current.at > 3000) {
      typed.current.at = Date.now();
      emit('typing', { conversationId: id, on: true });
    }
    clearTimeout(typed.current.off);
    typed.current.off = setTimeout(stopTyping, 4000);
  };

  const deliver = async (clientId: string) => {
    const draft = drafts.current.get(clientId);
    if (!draft) return;
    setMessages((old) => (old ?? []).map((m) => (m._id === clientId ? { ...m, state: 'sending' as const } : m)));
    try {
      const fields = { text: draft.text, replyTo: draft.replyTo?._id, clientId };
      const path = `/chat/conversations/${id}/messages`;
      const res = draft.files.length
        ? await sendForm(
          'post',
          path,
          fields,
          draft.files.map((file) => ({ field: 'files', file })),
        )
        : await api.post(path, { ...fields, share: draft.share && { kind: draft.share.kind, id: draft.share.id } });
      drafts.current.delete(clientId);
      setMessages((old) => put(old ?? [], res.data.data));
    } catch (e) {
      setMessages((old) => (old ?? []).map((m) => (m._id === clientId ? { ...m, state: 'failed' as const } : m)));
      setError(errorText(e));
      void detail.reload();
    }
  };

  const send = (share?: Shareable) => {
    const words = text.trim();
    if (editing) {
      if (!words) return;
      const target = editing;
      return void run(async () => {
        const res = await api.patch(`/chat/messages/${target._id}`, { text: words });
        setMessages((old) => (old ?? []).map((m) => (m._id === target._id ? res.data.data : m)));
        setEditing(null);
        setText('');
        input.current?.clear();
      });
    }
    if (!words && !files.length && !share) return;
    // What is shared goes with the words written so far; files chosen before stay for the next message.
    const sending = share ? [] : files;
    const clientId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    drafts.current.set(clientId, { text: words, files: sending, replyTo, share });
    // Shown at once, with a clock until the server has it.
    const placeholder: Message = {
      _id: clientId,
      conversationId: id,
      seq: 0,
      senderId: me,
      senderName: '',
      senderAvatar: '',
      kind: 'text',
      text: words,
      shared: share ? { kind: share.type, title: share.title, line: share.line } : null,
      files: sending.map((f) => ({ url: f.uri, name: f.name, type: f.type, size: f.size })),
      deleted: false,
      edited: false,
      replyTo: replyTo
        ? { _id: replyTo._id, senderId: replyTo.senderId, senderName: replyTo.senderName, text: replyTo.text || replyTo.shared?.title || replyTo.files[0]?.name || '' }
        : null,
      clientId,
      at: new Date().toISOString(),
      state: 'sending',
    };
    setMessages((old) => put(old ?? [], placeholder));
    setText('');
    if (!share) setFiles([]);
    setReplyTo(null);
    setError('');
    input.current?.clear();
    stopTyping();
    list.current?.scrollToOffset({ offset: 0, animated: true });
    void deliver(clientId);
  };

  const attach = () =>
    run(async () => {
      const file = await pickFile();
      if (file) setFiles((old) => [...old, file].slice(0, MOST_FILES));
    });
  const remove = (m: Message, everyone: boolean) =>
    run(async () => {
      const res = await api.delete(`/chat/messages/${m._id}${everyone ? '?for=everyone' : ''}`);
      setMessages((old) => (everyone ? (old ?? []).map((x) => (x._id === m._id ? res.data.data : x)) : (old ?? []).filter((x) => x._id !== m._id)));
    });
  const drop = (m: Message) => {
    drafts.current.delete(m._id);
    setMessages((old) => (old ?? []).filter((x) => x._id !== m._id));
  };
  const act = (work: () => Promise<unknown>) =>
    run(async () => {
      await work();
      await detail.reload();
    });

  /* ---------- drawing ---------- */

  // Newest first, for a list that grows upwards from the bottom.
  const shown = useMemo(() => [...(messages ?? [])].reverse(), [messages]);
  const group = d?.kind === 'group';
  const admin = group && d?.myRole !== 'member';

  if (!d || !messages) {
    return (
      <Screen>
        <Row gap={12} style={s.header}>
          <IconButton icon="back" label="Back" onPress={back} />
        </Row>
        <View style={{ padding: 20 }}>
          <Waiting error={detail.error ?? loadError} retry={() => (void detail.reload(), void load())} />
        </View>
      </Screen>
    );
  }

  const names = Object.values(typers);
  const options = (m: Message) =>
    wide && (!m.state || m.state === 'failed') ? (
      <View {...mark('more')}>
        <Pressable accessibilityRole="button" accessibilityLabel="Message options" onPress={() => setHeld(m)} style={s.more}>
          <Icon name="down" size={18} stroke={2.5} color={c.soft} />
        </Pressable>
      </View>
    ) : null;
  const status = names.length
    ? group
      ? `${names.length > 2 ? `${names.length} people are` : `${names.join(' and ')} ${names.length > 1 ? 'are' : 'is'}`} typing…`
      : 'typing…'
    : group
      ? `${d.members.length} members`
      : d.other?.online
        ? 'Online'
        : lastSeen(d.other?.lastSeen ?? null);

  const item = ({ item: m, index }: { item: Message; index: number }) => {
    const before = shown[index + 1];
    const after = shown[index - 1];
    const mine = m.senderId === me;
    const newDay = !before || !sameDay(before.at, m.at);
    const startsRun = newDay || !before || before.senderId !== m.senderId || before.kind === 'system';
    const endsRun = !after || after.senderId !== m.senderId || after.kind === 'system' || !sameDay(after.at, m.at);
    const pictures = m.files.filter((f) => f.type.startsWith('image/'));
    const papers = m.files.filter((f) => !f.type.startsWith('image/'));
    return (
      <View>
        {newDay ? (
          <View style={s.day}>
            <T size={13} lh={18} w={700} color={c.soft}>
              {dayName(m.at)}
            </T>
          </View>
        ) : null}
        {m.kind === 'system' ? (
          <View style={s.system}>
            <T size={13} lh={18} w={600} color={c.soft} center>
              {m.text}
            </T>
          </View>
        ) : (
          <Row gap={8} style={[s.line, mine ? s.lineMine : s.lineTheirs, { marginTop: startsRun ? 10 : 3 }]} {...mark('line')}>
            {mine ? options(m) : null}
            {group && !mine ? (
              <View style={{ width: 30 }}>{endsRun ? <Face uri={m.senderAvatar} name={m.senderName} size={30} /> : null}</View>
            ) : null}
            <RightClick on={() => setHeld(m)} style={s.held}>
              <Pressable
                accessibilityLabel={`${mine ? 'You' : m.senderName}: ${m.deleted ? 'deleted message' : m.text || m.shared?.title || 'attachment'}, ${clock(m.at)}`}
                onLongPress={() => setHeld(m)}
                onPress={m.state === 'failed' ? () => setHeld(m) : undefined}
                delayLongPress={300}
                style={[s.bubble, mine ? s.mine : s.theirs, m.state === 'failed' && { borderColor: c.bad }]}
              >
                {group && !mine && startsRun ? (
                  <T size={13} lh={17} w={800} color={c.link} lines={1}>
                    {m.senderName}
                  </T>
                ) : null}
                {m.replyTo ? (
                  <View style={s.quote}>
                    <T size={13} lh={17} w={800} lines={1}>
                      {m.replyTo.senderId === me ? 'You' : m.replyTo.senderName}
                    </T>
                    <T size={14} lh={18} w={500} color={c.soft} lines={2}>
                      {m.replyTo.text}
                    </T>
                  </View>
                ) : null}
                {m.shared ? (
                  <SharedCard
                    item={{ ...m.shared, by: m.shared.by || (m.senderId === me ? 'You' : m.senderName) }}
                    onPress={m.state ? undefined : () => go('shared', { id: m._id })}
                    onLongPress={() => setHeld(m)}
                  />
                ) : null}
                {pictures.map((f) => (
                  <Pressable
                    key={f.url}
                    accessibilityRole="imagebutton"
                    accessibilityLabel={f.name}
                    onPress={() => openLink(f.url)}
                    onLongPress={() => setHeld(m)}
                  >
                    <Image source={{ uri: f.url }} style={s.picture} contentFit="cover" />
                  </Pressable>
                ))}
                {papers.map((f) => (
                  <FileRow key={f.url} file={m.state ? { uri: f.url, name: f.name, type: f.type, size: f.size } : f} />
                ))}
                {m.deleted ? (
                  <T size={15} lh={21} w={500} color={c.soft} style={{ fontStyle: 'italic' }}>
                    This message was deleted
                  </T>
                ) : m.text ? (
                  <T size={16} lh={22} w={500}>
                    {m.text}
                  </T>
                ) : null}
                <Row gap={4} style={s.meta}>
                  {m.edited && !m.deleted ? (
                    <T size={11} lh={14} w={600} color={c.soft}>
                      Edited
                    </T>
                  ) : null}
                  <T size={11} lh={14} w={600} color={c.soft}>
                    {clock(m.at)}
                  </T>
                  {mine && !m.deleted ? <Ticks tick={m.state ?? tickOf(m.seq, receipts)} size={14} /> : null}
                </Row>
              </Pressable>
            </RightClick>
            {mine ? null : options(m)}
          </Row>
        )}
      </View>
    );
  };

  const menu = () => {
    const m = held;
    if (!m) return [];
    if (m.state === 'failed') {
      return [
        { title: 'Try again', icon: 'send' as const, onPress: () => void deliver(m._id) },
        { title: 'Delete', icon: 'trash' as const, bad: true, onPress: () => drop(m) },
      ];
    }
    if (m.state) return [];
    const mine = m.senderId === me;
    const age = Date.now() - new Date(m.at).getTime();
    return [
      ...(d.send.ok && !m.deleted
        ? [{ title: 'Reply', icon: 'chat' as const, onPress: () => (setEditing(null), setReplyTo(m), input.current?.focus()) }]
        : []),
      ...(m.text ? [{ title: 'Copy', icon: 'copy' as const, onPress: () => void Clipboard.setStringAsync(m.text) }] : []),
      ...(mine && !m.deleted && m.text && age < EDIT_MS && d.send.ok
        ? [
          {
            title: 'Edit',
            icon: 'pencil' as const,
            onPress: () => {
              setReplyTo(null);
              setFiles([]);
              setEditing(m);
              setText(m.text);
              input.current?.focus();
            },
          },
        ]
        : []),
      ...(!mine
        ? [{ title: 'Report', icon: 'flag' as const, onPress: () => go('report', { kind: 'message', id: m._id, name: m.senderName }) }]
        : []),
      { title: 'Delete for me', icon: 'trash' as const, onPress: () => void remove(m, false) },
      ...(!m.deleted && (admin || (mine && age < UNSEND_MS))
        ? [{ title: 'Delete for everyone', icon: 'trash' as const, bad: true, onPress: () => void remove(m, true) }]
        : []),
    ];
  };

  const cannot: Record<string, string> = {
    admins: 'Only admins can send messages',
    unavailable: 'You can’t message this person',
    waiting: `Waiting for ${d.name} to allow you`,
    apart: 'You can’t message each other any more',
  };
  const pad = { paddingBottom: typingNow ? 10 : Math.max(14, bottom + 8) };

  return (
    <Screen>
      <Row gap={10} style={s.header}>
        {wide ? null : <IconButton icon="back" label="Back" onPress={back} />}
        <Pressable accessibilityRole="button" accessibilityLabel={`${d.name}, ${status}`} onPress={() => go('groupInfo', { id })} style={s.who}>
          <Face uri={d.avatar} name={d.name} size={44} group={group} org={d.other?.org} online={d.other?.online} />
          <Col flex style={{ minWidth: 0 }}>
            <T size={19} lh={24} w={800} heading lines={1}>
              {d.name}
            </T>
            {status ? (
              <T size={13} lh={17} w={600} color={names.length ? c.link : c.soft} lines={1}>
                {status}
              </T>
            ) : null}
          </Col>
        </Pressable>
        {d.muted ? <Icon name="mute" size={20} color={c.soft} /> : null}
      </Row>

      <View style={{ flex: 1 }}>
        <FlatList
          ref={list}
          inverted
          data={shown}
          keyExtractor={(m) => m._id}
          renderItem={item}
          contentContainerStyle={s.list}
          keyboardShouldPersistTaps="handled"
          onEndReached={() => void older()}
          onEndReachedThreshold={0.4}
          onScroll={(e) => setAway(e.nativeEvent.contentOffset.y > 400)}
          scrollEventThrottle={100}
          initialNumToRender={20}
        />
        {away ? (
          <View style={s.down}>
            <IconButton
              icon="down"
              label="Go to the newest message"
              bg={c.yellow}
              onPress={() => list.current?.scrollToOffset({ offset: 0, animated: true })}
            />
          </View>
        ) : null}
      </View>

      {error ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 6 }}>
          <Note bad text={error} />
        </View>
      ) : null}

      {d.send.why === 'blocked' ? (
        <View style={[s.bar, pad]}>
          <Button title={`Unblock ${d.name}`} height={46} off={busy} onPress={() => void act(() => api.delete(`/chat/blocks/${d.other!._id}`))} />
        </View>
      ) : d.request === 'in' ? (
        <Col gap={10} style={[s.bar, pad]}>
          <T size={15} lh={20} w={700} center>
            {`Allow ${d.name} to chat with you?`}
          </T>
          <Row gap={8}>
            {d.canBlock ? <Button title="Block" height={46} flex off={busy} onPress={() => setBlocking(true)} /> : null}
            <Button
              title="Allow"
              height={46}
              flex
              bg={c.yellow}
              off={busy}
              onPress={() => void act(() => api.post(`/chat/conversations/${id}/accept`))}
            />
          </Row>
        </Col>
      ) : !d.send.ok ? (
        <View style={[s.bar, pad]}>
          <T size={15} lh={20} w={600} color={c.soft} center>
            {cannot[d.send.why] ?? cannot.unavailable}
          </T>
        </View>
      ) : (
        <Col gap={8} style={[s.bar, pad]}>
          {replyTo || editing ? (
            <Row gap={10} style={s.context}>
              <Icon name={editing ? 'pencil' : 'chat'} size={18} />
              <Col flex style={{ minWidth: 0 }}>
                <T size={13} lh={17} w={800} lines={1}>
                  {editing ? 'Editing' : replyTo!.senderId === me ? 'You' : replyTo!.senderName}
                </T>
                <T size={14} lh={18} w={500} color={c.soft} lines={1}>
                  {(editing ?? replyTo)!.text || (editing ?? replyTo)!.shared?.title || (editing ?? replyTo)!.files[0]?.name}
                </T>
              </Col>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel"
                hitSlop={10}
                onPress={() => {
                  if (editing) {
                    setText('');
                    input.current?.clear();
                  }
                  setEditing(null);
                  setReplyTo(null);
                }}
              >
                <Icon name="close" size={20} />
              </Pressable>
            </Row>
          ) : null}
          {files.map((f, i) => (
            <FileRow key={`${f.uri}${i}`} file={f} onRemove={() => setFiles((old) => old.filter((_, at) => at !== i))} />
          ))}
          <Row gap={8} style={{ alignItems: 'flex-end' }}>
            {editing ? null : <IconButton icon="clip" label="Attach" onPress={() => setAttaching(true)} />}
            <View style={s.box}>
              <TextInput
                ref={input}
                accessibilityLabel="Message"
                placeholder="Message"
                placeholderTextColor="#757575"
                multiline
                maxLength={4000}
                value={text}
                onChangeText={write}
                onKeyPress={(e) => {
                  const key = e.nativeEvent as unknown as KeyboardEvent;
                  if (!wide || key.key !== 'Enter' || key.shiftKey || key.isComposing) return;
                  e.preventDefault();
                  send();
                }}
                onContentSizeChange={(e) => setTall(Math.min(110, Math.max(22, Math.ceil(e.nativeEvent.contentSize.height))))}
                style={[s.input, { height: text ? tall : 22 }]}
              />
            </View>
            <IconButton
              icon={editing ? 'check' : 'send'}
              label={editing ? 'Save' : 'Send'}
              bg={text.trim() || files.length ? c.yellow : c.white}
              onPress={() => send()}
            />
          </Row>
        </Col>
      )}

      <Menu
        open={attaching}
        onClose={() => setAttaching(false)}
        items={[
          { title: 'Photo or file', icon: 'clip', onPress: () => void attach() },
          { title: 'Exam, homework or notes', icon: 'book', onPress: () => setSharing(true) },
        ]}
      />
      {sharing ? (
        <SharePicker
          onClose={() => setSharing(false)}
          onPick={(it) => {
            setSharing(false);
            send(it);
          }}
        />
      ) : null}
      <Menu open={!!held} onClose={() => setHeld(null)} items={menu()} />
      <Confirm
        open={blocking}
        title={`Block ${d.name}?`}
        text="They will not be able to message you."
        yes="Block"
        bad
        busy={busy}
        onNo={() => setBlocking(false)}
        onYes={async () => {
          await act(() => api.put(`/chat/blocks/${d.other!._id}`));
          setBlocking(false);
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  header: { alignItems: 'center', paddingTop: 12, paddingBottom: 10, paddingLeft: 16, paddingRight: 20, borderBottomWidth: 2.5, borderColor: c.ink },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  list: { paddingHorizontal: 12, paddingVertical: 12 },
  day: {
    alignSelf: 'center',
    marginTop: 14,
    marginBottom: 4,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  system: {
    alignSelf: 'center',
    maxWidth: '86%',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  line: { alignItems: 'flex-end' },
  lineMine: { justifyContent: 'flex-end', paddingLeft: 48 },
  lineTheirs: { justifyContent: 'flex-start', paddingRight: 48 },
  bubble: {
    flexShrink: 1,
    minWidth: 84,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 6,
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: c.ink,
    gap: 6,
  },
  mine: { backgroundColor: c.yellow, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: c.white, borderBottomLeftRadius: 6 },
  quote: { paddingLeft: 8, paddingVertical: 2, borderLeftWidth: 4, borderColor: c.ink, backgroundColor: 'rgba(26,26,26,0.06)', borderRadius: 6 },
  picture: { width: 220, height: 220, borderRadius: 12, borderWidth: 2, borderColor: c.ink, backgroundColor: c.cream },
  held: { flexShrink: 1, maxWidth: 620 },
  more: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  meta: { alignSelf: 'flex-end', alignItems: 'center' },
  down: { position: 'absolute', right: 16, bottom: 12 },
  bar: { paddingTop: 10, paddingLeft: 14, paddingRight: 18, borderTopWidth: 2.5, borderColor: c.ink },
  context: {
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderLeftWidth: 5,
    borderColor: c.ink,
    backgroundColor: c.white,
  },
  box: {
    flex: 1,
    minHeight: 48,
    maxHeight: 130,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 2.5,
    borderColor: c.ink,
    backgroundColor: c.white,
  },
  input: {
    fontFamily: font[500],
    fontSize: 16,
    lineHeight: 22,
    color: c.ink,
    padding: 0,
    textAlignVertical: 'center',
    outlineStyle: 'none',
    scrollbarWidth: 'none',
  } as never,
});
