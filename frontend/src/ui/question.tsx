import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { API_URL } from '@/services/api';

import { Note, useAction } from './data';
import type { Choice, Passage, PaperQuestion, Pic } from './exams';
import { Icon } from './icons';
import { Button, Card, Field, IconButton, Link, Press, Row, T } from './kit';
import { Words } from './maths';
import { type Picked, pickPicture } from './pictures';
import { c } from './theme';

/* How a question looks, the same wherever it is shown: while taking an exam, in solutions, practice and the editor. */

/** The link to a picture changes every hour; the key does not, so the phone keeps what it has loaded. Pictures of past papers come from our own server. */
const source = (pic: Pic) => ({ uri: pic.url.startsWith('/') ? API_URL + pic.url : pic.url, cacheKey: pic.key });

/** A picture as wide as its place allows, and not too tall. Pressing it opens it large; in an option only its corner does, as the rest chooses the option. */
export function Picture({ pic, tall = 260, corner }: { pic: Pic; tall?: number; corner?: boolean }) {
  const [shape, setShape] = useState(0);
  const [large, setLarge] = useState(false);
  const image = (
    <Image
      source={source(pic)}
      accessibilityLabel="Picture"
      contentFit="contain"
      onLoad={(e) => setShape(e.source.width / (e.source.height || 1))}
      style={{ width: '100%', maxHeight: tall, aspectRatio: shape || 16 / 9 }}
    />
  );
  return (
    <>
      {corner ? (
        <View>
          {image}
          {/* No role: this stands inside the option, which is a button itself. */}
          <Pressable
            accessibilityLabel="Make the picture larger"
            hitSlop={8}
            onPress={() => setLarge(true)}
            style={{ position: 'absolute', right: 0, bottom: 0, padding: 6, borderRadius: 10, borderWidth: 2, borderColor: c.ink, backgroundColor: c.white }}
          >
            <Icon name="search" size={16} stroke={2.5} />
          </Pressable>
        </View>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="Make the picture larger" onPress={() => setLarge(true)}>
          {image}
        </Pressable>
      )}
      {large ? <Large pic={pic} onClose={() => setLarge(false)} /> : null}
    </>
  );
}

function Large({ pic, onClose }: { pic: Pic; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const from = useSharedValue({ scale: 1, x: 0, y: 0 });
  const note = () => {
    'worklet';
    from.value = { scale: scale.value, x: x.value, y: y.value };
  };
  const pinch = Gesture.Pinch()
    .onStart(note)
    .onUpdate((e) => {
      scale.value = Math.min(6, Math.max(1, from.value.scale * e.scale));
    });
  const pan = Gesture.Pan()
    .onStart(note)
    .onUpdate((e) => {
      const reach = scale.value - 1;
      x.value = Math.max((-width * reach) / 2, Math.min((width * reach) / 2, from.value.x + e.translationX));
      y.value = Math.max((-height * reach) / 2, Math.min((height * reach) / 2, from.value.y + e.translationY));
    });
  const twice = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      scale.value = scale.value > 1 ? 1 : 2.5;
      x.value = 0;
      y.value = 0;
    });
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }] }));
  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.white }}>
        <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, twice)}>
          <Animated.View style={[{ width, height }, moved]}>
            <Image source={source(pic)} contentFit="contain" style={{ flex: 1 }} accessibilityLabel="Picture" />
          </Animated.View>
        </GestureDetector>
        <View style={{ position: 'absolute', top: top + 12, right: 16 }}>
          <IconButton icon="close" label="Close the picture" onPress={onClose} />
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

/** Loads pictures before they are needed, so that they are there without a connection. */
export const Preload = ({ pics }: { pics: Pic[] }) => (
  <View pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}>
    {pics.map((p) => (
      <Image key={p.key} source={source(p)} style={{ width: 1, height: 1 }} />
    ))}
  </View>
);
export const picturesOf = (questions: PaperQuestion[], passages: Passage[] = []) =>
  [...passages.map((p) => p.image), ...questions.flatMap((q) => [q.image, ...q.options.map((o) => o.image)])].filter((p): p is Pic => !!p);

/** The passage a question is about. Folded, it takes one line. */
export function PassageCard({ passage }: { passage?: Passage }) {
  const [open, setOpen] = useState(true);
  if (!passage) return null;
  return (
    <Card lift={4} gap={10} bg={c.white}>
      <Press row gap={10} label={open ? 'Hide the passage' : 'Show the passage'} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} hitSlop={8}>
        <T size={15} lh={20} w={800} style={{ flex: 1 }}>
          Passage
        </T>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon name="down" size={20} stroke={2.5} />
        </View>
      </Press>
      {open ? (
        <>
          {passage.text ? (
            <Words size={16} lh={24}>
              {passage.text}
            </Words>
          ) : null}
          {passage.image ? <Picture pic={passage.image} /> : null}
        </>
      ) : null}
    </Card>
  );
}
export const passageOf = (q: PaperQuestion, passages?: Passage[]) => passages?.find((p) => p._id === q.passageId);

/** The words and the picture of a question, without a card around them. */
export function QuestionText({ q, size = 17, lh = 25, w = 600 }: { q: { text: string; image: Pic | null }; size?: number; lh?: number; w?: 600 | 700 }) {
  return (
    <>
      {q.text ? (
        <Words size={size} lh={lh} w={w}>
          {q.text}
        </Words>
      ) : null}
      {q.image ? <Picture pic={q.image} /> : null}
    </>
  );
}
/** What stands on an option. */
export const OptionText = ({ o }: { o: Choice }) => (
  <View style={{ gap: 6 }}>
    {o.text ? (
      <Words size={17} lh={24} w={600} left>
        {o.text}
      </Words>
    ) : null}
    {o.image ? <Picture pic={o.image} tall={150} corner /> : null}
  </View>
);

/** Keeps what can be part of a number. */
export const numeral = (v: string) => v.replace(/[−–]/g, '-').replace(/[^0-9०-९.+-]/g, '').slice(0, 20);
export function NumberField({ value, onChange, label = 'Your answer', off }: { value: string; onChange: (v: string) => void; label?: string; off?: boolean }) {
  return (
    <Field
      label={label}
      value={value}
      onChangeText={(v) => onChange(numeral(v))}
      // The phone's number keys: with a minus and a point on both systems.
      keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
      editable={!off}
      autoComplete="off"
      style={{ flex: 1 }}
    />
  );
}

/* ---------- choosing pictures in the editor ---------- */

/** A picture in the editor: one that is stored, with the word the server knows it by, or one just chosen. */
export type Slot = { pic: Pic; keep: string } | { file: Picked } | null;
export const kept = (pic: Pic | null | undefined, keep = 'keep'): Slot => (pic ? { pic, keep } : null);
export const slotWord = (slot: Slot) => (!slot ? undefined : 'file' in slot ? 'new' : slot.keep);

export function PictureSlot({ slot, onChange, title, tall = 160 }: { slot: Slot; onChange: (s: Slot) => void; title: string; tall?: number }) {
  const { busy, error, run } = useAction();
  const choose = () =>
    run(async () => {
      const file = await pickPicture(null);
      if (file) onChange({ file });
    });
  return (
    <View style={{ gap: 8 }}>
      {slot ? (
        <View style={{ borderWidth: 2, borderColor: c.ink, borderRadius: 14, padding: 8, gap: 8, backgroundColor: c.white }}>
          <Picture pic={'file' in slot ? { url: slot.file.uri, key: slot.file.uri } : slot.pic} tall={tall} />
          <Row gap={16} style={{ justifyContent: 'flex-end' }}>
            <Link title="Change" onPress={choose} />
            <Link title="Remove" onPress={() => onChange(null)} />
          </Row>
        </View>
      ) : (
        <Button title={busy ? 'Opening…' : title} icon="image" height={42} off={busy} onPress={choose} style={{ alignSelf: 'flex-start' }} />
      )}
      <Note bad text={error} />
    </View>
  );
}
