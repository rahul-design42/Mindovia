import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useLoad, Waiting } from './data';
import { Icon, type IconName } from './icons';
import { Card, Col, Field, IconButton, Row, T, Tag, Tile } from './kit';
import { c } from './theme';

/* Sharing exams, past papers, homework, notes and lectures over the chat: what the chat and the screens of these things have in common. */

export type SharedKind = 'exam' | 'paper' | 'homework' | 'note' | 'lecture';
export const SHARED: Record<SharedKind, { name: string; icon: IconName; bg: string }> = {
  exam: { name: 'Exam', icon: 'file', bg: c.blue },
  paper: { name: 'Past paper', icon: 'book', bg: c.purple },
  homework: { name: 'Homework', icon: 'pencil', bg: c.green },
  note: { name: 'Note', icon: 'bookmark', bg: c.coral },
  lecture: { name: 'Lecture', icon: 'play', bg: c.coral },
};

/** `kind` and `id` say to the server what it is; `type` is what it looks like. */
export type Shareable = { kind: 'exam' | 'homework' | 'material' | 'saved'; id: string; type: SharedKind; title: string; line: string };

/** What a message shares, inside its bubble. Pressing it opens it. */
export function SharedCard({ item, onPress, onLongPress }: { item: { kind: SharedKind; title: string; line: string; by?: string }; onPress?: () => void; onLongPress?: () => void }) {
  const look = SHARED[item.kind];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${look.name}: ${item.title}${item.by ? `, shared by ${item.by}` : ''}`} disabled={!onPress} onPress={onPress} onLongPress={onLongPress} style={s.card}>
      <Tile size={40} bg={look.bg}>
        <Icon name={look.icon} size={20} />
      </Tile>
      <Col flex style={{ minWidth: 0 }} gap={2}>
        <T size={12} lh={16} w={700} color={c.soft}>
          {look.name}
        </T>
        <T size={15} lh={20} w={800} lines={2}>
          {item.title}
        </T>
        {item.line ? (
          <T size={13} lh={17} w={600} color={c.soft} lines={1}>
            {item.line}
          </T>
        ) : null}
        {item.by ? (
          <Row style={{ marginTop: 2 }}>
            <Tag title={`Shared by ${item.by}`} bg={look.bg} />
          </Row>
        ) : null}
      </Col>
      <Icon name="chevron" size={18} stroke={2.5} />
    </Pressable>
  );
}

/** Everything the person can share, to choose one from. */
export function SharePicker({ onPick, onClose }: { onPick: (it: Shareable) => void; onClose: () => void }) {
  const { data, error, reload } = useLoad<{ title: string; items: Shareable[] }[]>('/share');
  const [q, setQ] = useState('');
  const words = q.trim().toLowerCase();
  const groups = (data ?? []).map((g) => ({ ...g, items: g.items.filter((it) => it.title.toLowerCase().includes(words)) })).filter((g) => g.items.length);
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable accessible={false} style={s.back} onPress={onClose}>
        <Pressable accessible={false} style={s.box}>
          <Card lift={6} pad={[14, 14]} gap={12} style={{ flexShrink: 1 }}>
            <Row gap={10}>
              <T size={20} lh={26} w={800} heading style={{ flex: 1 }}>
                Share
              </T>
              <IconButton icon="close" label="Close" onPress={onClose} />
            </Row>
            {data?.length ? <Field icon="search" placeholder="Search" value={q} onChangeText={setQ} autoCapitalize="none" autoCorrect={false} /> : null}
            <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 14, paddingBottom: 4 }} keyboardShouldPersistTaps="handled">
              {!data ? (
                <Waiting error={error} retry={reload} />
              ) : groups.length ? (
                groups.map((g) => (
                  <Col key={g.title} gap={4}>
                    <T size={14} lh={18} w={700} color={c.soft}>
                      {g.title}
                    </T>
                    {g.items.map((it) => (
                      <Pressable
                        key={it.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Share ${it.title}`}
                        onPress={() => onPick(it)}
                        style={({ pressed }) => [s.row, pressed && { backgroundColor: c.cream }]}
                      >
                        <Tile size={38} bg={SHARED[it.type].bg}>
                          <Icon name={SHARED[it.type].icon} size={18} />
                        </Tile>
                        <Col flex style={{ minWidth: 0 }}>
                          <T size={16} lh={21} w={700} lines={1}>
                            {it.title}
                          </T>
                          {it.line ? (
                            <T size={13} lh={17} w={600} color={c.soft} lines={1}>
                              {it.line}
                            </T>
                          ) : null}
                        </Col>
                      </Pressable>
                    ))}
                  </Col>
                ))
              ) : (
                <View style={{ paddingVertical: 20 }}>
                  <T w={600} color={c.soft} center>
                    {data.length ? 'Nothing matches' : 'You have nothing to share yet'}
                  </T>
                </View>
              )}
            </ScrollView>
          </Card>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: 250,
    maxWidth: '100%',
    padding: 10,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: c.ink,
    backgroundColor: c.white,
  },
  back: { flex: 1, backgroundColor: 'rgba(26,26,26,0.45)', justifyContent: 'center', padding: 20 },
  box: { width: '100%', maxWidth: 480, maxHeight: '84%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6, paddingHorizontal: 6, borderRadius: 12 },
});
