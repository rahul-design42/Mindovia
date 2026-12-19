import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './icons';
import { Button, Card, Field, Row, T } from './kit';
import { c } from './theme';

/**
 * A question in the middle of the screen. With `onYes` it asks for a yes or a no;
 * without it there is one button that closes it.
 */
export function Confirm({
  open,
  title,
  text,
  yes = 'OK',
  no = 'Cancel',
  bad,
  busy,
  onYes,
  onNo,
}: {
  open: boolean;
  title: string;
  text?: string;
  yes?: string;
  no?: string;
  bad?: boolean;
  busy?: boolean;
  onYes?: () => void;
  onNo: () => void;
}) {
  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={onNo}>
      <Pressable accessible={false} style={s.back} onPress={busy ? undefined : onNo}>
        {/* Taps on the card itself must not close it. */}
        <Pressable accessible={false} style={s.box}>
          <Card lift={6} pad={[18, 18]} gap={10} accessibilityRole="alert">
            <T size={20} lh={26} w={800} heading>
              {title}
            </T>
            {text ? (
              <T size={16} lh={22} w={600} color={c.soft}>
                {text}
              </T>
            ) : null}
            <Row gap={10} style={s.buttons}>
              {onYes ? <Button title={no} height={46} flex off={busy} onPress={onNo} /> : null}
              <Button title={yes} height={46} flex bg={bad ? c.coral : c.yellow} off={busy} onPress={onYes ?? onNo} />
            </Row>
          </Card>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Asks for a reason before something serious is done. The reason goes to the person it concerns. */
export function ReasonDialog({
  open,
  title,
  text,
  yes,
  busy,
  error,
  onYes,
  onNo,
}: {
  open: boolean;
  title: string;
  text?: string;
  yes: string;
  busy?: boolean;
  error?: string;
  onYes: (reason: string) => void;
  onNo: () => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={onNo}>
      <Pressable accessible={false} style={s.back} onPress={busy ? undefined : onNo}>
        <Pressable accessible={false} style={s.box}>
          <Card lift={6} pad={[18, 18]} gap={10}>
            <T size={20} lh={26} w={800} heading>
              {title}
            </T>
            {text ? (
              <T size={15} lh={21} w={600} color={c.soft}>
                {text}
              </T>
            ) : null}
            <Field label="Reason" placeholder="They will see this" value={reason} onChangeText={setReason} maxLength={300} multiline />
            {error ? (
              <T size={14} lh={19} w={700} color={c.bad}>
                {error}
              </T>
            ) : null}
            <Row gap={10} style={s.buttons}>
              <Button title="Cancel" height={46} flex off={busy} onPress={onNo} />
              <Button title={yes} height={46} flex bg={c.coral} off={busy || reason.trim().length < 3} onPress={() => onYes(reason.trim())} />
            </Row>
          </Card>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** A short list of things to do, opened by a long press or a "more" button. Pressing outside closes it. */
export function Menu({
  open,
  title,
  items,
  onClose,
}: {
  open: boolean;
  title?: string;
  items: { title: string; icon?: IconName; bad?: boolean; onPress: () => void }[];
  onClose: () => void;
}) {
  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable accessible={false} style={s.back} onPress={onClose}>
        <Pressable accessible={false} style={s.box}>
          <Card lift={6} pad={[10, 10]} gap={2} accessibilityRole="menu">
            {title ? (
              <T size={15} lh={20} w={700} color={c.soft} lines={2} style={{ paddingHorizontal: 10, paddingVertical: 6 }}>
                {title}
              </T>
            ) : null}
            {items.map((it) => (
              <Pressable
                key={it.title}
                accessibilityRole="menuitem"
                onPress={() => {
                  onClose();
                  it.onPress();
                }}
                style={({ pressed }) => [s.item, pressed && { backgroundColor: c.cream }]}
              >
                {it.icon ? <Icon name={it.icon} size={20} color={it.bad ? c.bad : c.ink} /> : null}
                <T size={17} w={700} color={it.bad ? c.bad : c.ink}>
                  {it.title}
                </T>
              </Pressable>
            ))}
          </Card>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(26,26,26,0.45)', justifyContent: 'center', padding: 24 },
  box: { width: '100%', maxWidth: 420, alignSelf: 'center' },
  buttons: { marginTop: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 10, borderRadius: 12 },
});
