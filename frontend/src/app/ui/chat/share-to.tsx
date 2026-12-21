import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import api from '@/services/api';
import { type ChatRow, Face, type Person, PersonRow } from '@/ui/chat';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { swap } from '@/ui/exams';
import { CheckMark } from '@/ui/inputs';
import { back, Body, Button, Card, Col, Field, Footer, Header, Row, Screen, T } from '@/ui/kit';
import { Heading } from '@/ui/space/shared';
import { c } from '@/ui/theme';

const MOST = 10;

/** Sends an exam, homework, note or lecture to chats and people. Params: kind, id, title. */
export default function ShareToScreen() {
  const { kind, id, title } = useLocalSearchParams<{ kind?: string; id?: string; title?: string }>();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<{ id: string; person: boolean; name: string }[]>([]);
  const [words, setWords] = useState('');
  const [failed, setFailed] = useState('');
  const chats = useLoad<{ chats: ChatRow[] }>('/chat/conversations');
  const people = useLoad<(Person & { known: boolean })[]>(`/chat/people?q=${encodeURIComponent(q.trim())}`);
  const { busy, error, run } = useAction();
  // The same for every try, so that nobody gets it twice after a lost answer.
  const [clientId] = useState(() => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

  const has = (key: string) => picked.some((p) => p.id === key);
  const press = (key: string, person: boolean, name: string) =>
    setPicked((old) => (has(key) ? old.filter((p) => p.id !== key) : old.length < MOST ? [...old, { id: key, person, name }] : old));
  const find = q.trim().toLowerCase();
  const open = (chats.data?.chats ?? []).filter((r) => !r.request && (r.kind === 'group' || r.other?._id));
  const shown = open.filter((r) => r.name.toLowerCase().includes(find));
  // People already among the chats are not listed twice.
  const others = (people.data ?? []).filter((p) => p.known && !open.some((r) => r.other?._id === p._id));

  const send = () =>
    run(async () => {
      const res = await api.post('/share', {
        kind,
        id,
        text: words.trim(),
        conversationIds: picked.filter((p) => !p.person).map((p) => p.id),
        userIds: picked.filter((p) => p.person).map((p) => p.id),
        clientId,
      });
      const bad: { id: string; why: string }[] = res.data.data.failed;
      if (bad.length) {
        // Those who did not get it stay chosen.
        setFailed(bad.map((b) => `${picked.find((p) => p.id === b.id)?.name}: ${b.why}`).join('\n'));
        setPicked((old) => old.filter((p) => bad.some((b) => b.id === p.id)));
      } else if (picked.length === 1) swap('conversation', { id: res.data.data.sent[0] });
      else back();
    });

  return (
    <Screen>
      <Header title="Share" subtitle={title} />
      <Body gap={12}>
        <Field icon="search" placeholder="Search" onChangeText={setQ} autoCapitalize="none" autoCorrect={false} />
        {!chats.data ? (
          <Waiting error={chats.error} retry={chats.reload} />
        ) : (
          <>
            {shown.length ? (
              <Col gap={2}>
                <Heading title="Chats" />
                {shown.map((r) => (
                  <Pressable
                    key={r._id}
                    accessibilityRole="checkbox"
                    accessibilityLabel={r.name}
                    accessibilityState={{ checked: has(r._id) }}
                    onPress={() => press(r._id, false, r.name)}
                    style={s.row}
                  >
                    <Face uri={r.avatar} name={r.name} size={46} group={r.kind === 'group'} org={r.other?.org} />
                    <T size={17} lh={22} w={700} lines={1} style={{ flex: 1 }}>
                      {r.name}
                    </T>
                    <CheckMark on={has(r._id)} />
                  </Pressable>
                ))}
              </Col>
            ) : null}
            {others.length ? (
              <Col gap={2}>
                <Heading title="People" />
                {others.map((p) => (
                  <PersonRow key={p._id} person={p} onPress={() => press(p._id, true, p.displayName)} right={<CheckMark on={has(p._id)} />} />
                ))}
              </Col>
            ) : null}
            {people.data && !shown.length && !others.length ? (
              <Card>
                <T w={600} color={c.soft} center>
                  Nobody found
                </T>
              </Card>
            ) : null}
          </>
        )}
      </Body>
      {picked.length ? (
        <Footer column>
          <Note bad text={error || failed} />
          <Row gap={10}>
            <Field placeholder="Add a message" value={words} onChangeText={setWords} maxLength={1000} style={{ flex: 1 }} />
          </Row>
          <Button title={busy ? 'Sending…' : `Send to ${picked.length === 1 ? picked[0].name : picked.length}`} icon="send" bg={c.yellow} off={busy} onPress={send} />
        </Footer>
      ) : null}
    </Screen>
  );
}

const s = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 16 } });
