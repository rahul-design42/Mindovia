import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useScroller } from './keyboard';

const HOLD_MS = 350;
const EDGE = 70; // this close to the top or bottom of the list area, the page scrolls
const STEP = 9;

/**
 * A list whose rows can be put in a new order: hold a row, then move it up or down.
 * `onOrder` gets the ids in their new order and answers whether the change was kept.
 */
export function DragList<T>({
  items,
  idOf,
  render,
  onOrder,
  gap = 12,
  off,
}: {
  items: T[];
  idOf: (item: T) => string;
  render: (item: T, index: number) => React.ReactNode;
  onOrder: (ids: string[]) => Promise<boolean> | boolean;
  gap?: number;
  off?: boolean;
}) {
  // The order shown between dropping a row and the new list arriving.
  const [moved, setMoved] = useState<string[] | null>(null);
  const [held, setHeld] = useState(false);
  const signature = items.map(idOf).join(',');
  const [seen, setSeen] = useState(signature);
  if (seen !== signature) {
    setSeen(signature);
    setMoved(null);
  }
  const byId = new Map(items.map((x) => [idOf(x), x]));
  const list = moved && moved.length === items.length && moved.every((id) => byId.has(id)) ? moved.map((id) => byId.get(id)!) : items;

  const active = useSharedValue(-1);
  const target = useSharedValue(-1);
  const finger = useSharedValue(0);
  const scrolled = useSharedValue(0);
  const heights = useSharedValue<number[]>([]);
  const top = useSharedValue(0);
  const bottom = useSharedValue(0);
  const edge = useSharedValue(0);
  const measured = useRef<number[]>([]);
  const scroller = useScroller();
  const creeping = useRef<ReturnType<typeof setInterval>>(undefined);

  // Works out where the held row would land.
  useAnimatedReaction(
    () => (active.value < 0 ? null : finger.value + scrolled.value),
    (by) => {
      if (by === null) return;
      const h = heights.value;
      let at = active.value;
      let passed = 0;
      if (by > 0) {
        while (at < h.length - 1 && by > passed + (h[at + 1] + gap) / 2) passed += h[++at] + gap;
      } else {
        while (at > 0 && -by > passed + (h[at - 1] + gap) / 2) passed += h[--at] + gap;
      }
      target.value = at;
    },
  );

  const creep = (direction: number) => {
    clearInterval(creeping.current);
    if (!direction) return;
    let last = scroller.offset();
    creeping.current = setInterval(() => {
      const now = scroller.offset();
      scrolled.value += now - last;
      last = now;
      scroller.scrollTo(Math.max(0, now + direction * STEP));
    }, 16);
  };
  const rest = () => {
    active.value = -1;
    target.value = -1;
    finger.value = 0;
    scrolled.value = 0;
    edge.value = 0;
  };
  const grab = () => {
    setHeld(true);
    scroller.lock(true);
    scroller.measure((y, height) => {
      top.value = y;
      bottom.value = y + height;
    });
  };
  const drop = (from: number, to: number) => {
    creep(0);
    scroller.lock(false);
    setHeld(false);
    if (from === to || from < 0 || to < 0) return rest();
    const ids = list.map(idOf);
    ids.splice(to, 0, ...ids.splice(from, 1));
    setMoved(ids);
    void Promise.resolve(onOrder(ids)).then((kept) => !kept && setMoved(null));
  };
  // Rows go back to their own places in the same pass that draws the new order.
  const shown = list.map(idOf).join(',');
  useEffect(rest, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      clearInterval(creeping.current);
      scroller.lock(false);
    },
    [scroller],
  );

  return (
    <View style={{ gap }}>
      {list.map((item, index) => (
        <DragRow
          key={idOf(item)}
          index={index}
          gap={gap}
          off={off || list.length < 2}
          held={held}
          shared={{ active, target, finger, scrolled, heights, top, bottom, edge }}
          onHeight={(h) => {
            measured.current[index] = h;
            measured.current.length = list.length;
            heights.value = [...measured.current];
          }}
          onGrab={grab}
          onEdge={creep}
          onDrop={drop}
        >
          {render(item, index)}
        </DragRow>
      ))}
    </View>
  );
}

type Shared = Record<'active' | 'target' | 'finger' | 'scrolled' | 'top' | 'bottom' | 'edge', SharedValue<number>> & {
  heights: SharedValue<number[]>;
};

function DragRow({
  index,
  gap,
  off,
  held,
  shared,
  onHeight,
  onGrab,
  onEdge,
  onDrop,
  children,
}: {
  index: number;
  gap: number;
  off?: boolean;
  held: boolean;
  shared: Shared;
  onHeight: (h: number) => void;
  onGrab: () => void;
  onEdge: (direction: number) => void;
  onDrop: (from: number, to: number) => void;
  children: React.ReactNode;
}) {
  const { active, target, finger, scrolled, heights, top, bottom, edge } = shared;
  const pan = Gesture.Pan()
    .enabled(!off)
    .activateAfterLongPress(HOLD_MS)
    .onStart(() => {
      active.value = index;
      target.value = index;
      finger.value = 0;
      scrolled.value = 0;
      runOnJS(onGrab)();
    })
    .onUpdate((e) => {
      if (active.value !== index) return;
      finger.value = e.translationY;
      const near = bottom.value > top.value ? (e.absoluteY < top.value + EDGE ? -1 : e.absoluteY > bottom.value - EDGE ? 1 : 0) : 0;
      if (near !== edge.value) {
        edge.value = near;
        runOnJS(onEdge)(near);
      }
    })
    .onFinalize(() => {
      if (active.value !== index) return;
      const to = target.value;
      const h = heights.value;
      // Slide into the gap the other rows have opened, then hand over to the new order.
      let slot = 0;
      for (let i = Math.min(index, to); i <= Math.max(index, to); i++) if (i !== index) slot += h[i] + gap;
      runOnJS(onEdge)(0);
      const end = (to < index ? -slot : slot) - scrolled.value;
      finger.value = withTiming(end, { duration: 140 }, () => runOnJS(onDrop)(index, to));
    });

  const style = useAnimatedStyle(() => {
    const a = active.value;
    if (a < 0) return { transform: [{ translateY: 0 }, { scale: 1 }], zIndex: 0 };
    if (a === index) return { transform: [{ translateY: finger.value + scrolled.value }, { scale: 1.02 }], zIndex: 5 };
    const t = target.value;
    const room = (heights.value[a] ?? 0) + gap;
    const by = a < index && index <= t ? -room : t <= index && index < a ? room : 0;
    return { transform: [{ translateY: withTiming(by, { duration: 140 }) }, { scale: 1 }], zIndex: 0 };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={style} onLayout={(e) => onHeight(e.nativeEvent.layout.height)}>
        {/* While a row is held nothing inside the rows reacts, so letting go is not read as a tap. */}
        <View pointerEvents={held ? 'none' : 'auto'}>{children}</View>
      </Animated.View>
    </GestureDetector>
  );
}
