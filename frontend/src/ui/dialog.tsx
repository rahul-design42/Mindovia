import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Row, T } from './kit';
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

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(26,26,26,0.45)', justifyContent: 'center', padding: 24 },
  box: { width: '100%', maxWidth: 420, alignSelf: 'center' },
  buttons: { marginTop: 6 },
});
