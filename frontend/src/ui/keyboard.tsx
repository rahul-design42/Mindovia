import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView as PlainAvoidingView,
  Platform,
  ScrollView,
  TextInput,
  TurboModuleRegistry,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from 'react-native';
import { KeyboardAvoidingView, KeyboardEvents } from 'react-native-keyboard-controller';

/*
 * Keyboard handling for every screen. Screen and AdminShell wrap their content in
 * KeyboardRoom, which takes the keyboard's height away from the screen. The part that
 * scrolls (KeyboardScroll) gets smaller and moves the field being typed in into view.
 * Screens need no keyboard code of their own, as long as their inputs come from the kit.
 */

const web = Platform.OS === 'web';
/** False on the web, and in an app build made without the keyboard library. */
export const hasKeyboardLibrary = !web && !!TurboModuleRegistry.get('KeyboardController');

const OpenContext = createContext(false);
/** True while the on-screen keyboard is showing. */
export const useKeyboardOpen = () => useContext(OpenContext);

/** Phone browsers lay the keyboard over the page. The visual viewport is the part left uncovered. */
function useWebKeyboard() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const view = web && typeof window !== 'undefined' ? window.visualViewport : null;
    if (!view) return;
    const update = () => {
      const covered = window.innerHeight - view.height - view.offsetTop;
      // Small differences are browser bars, and a changed scale means the person zoomed in.
      setHeight(view.scale === 1 && covered > 120 ? covered : 0);
    };
    view.addEventListener('resize', update);
    view.addEventListener('scroll', update);
    return () => {
      view.removeEventListener('resize', update);
      view.removeEventListener('scroll', update);
    };
  }, []);
  return height;
}

function useNativeKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (web) return;
    const show = () => setOpen(true);
    const hide = () => setOpen(false);
    const subs = hasKeyboardLibrary
      ? [KeyboardEvents.addListener('keyboardWillShow', show), KeyboardEvents.addListener('keyboardDidHide', hide)]
      : [Keyboard.addListener('keyboardDidShow', show), Keyboard.addListener('keyboardDidHide', hide)];
    return () => subs.forEach((sub) => sub.remove());
  }, []);
  return open;
}

/** `above` and `below`: what stands in the room that is left, with the children in the middle of the height. */
export function KeyboardRoom({ children, above, below }: { children: React.ReactNode; above?: React.ReactNode; below?: React.ReactNode }) {
  const covered = useWebKeyboard();
  const open = useNativeKeyboardOpen() || covered > 0;
  const inside = <OpenContext.Provider value={open}>{children}</OpenContext.Provider>;
  if (web) {
    return (
      <View style={{ flex: 1, paddingBottom: covered }}>
        {above}
        {inside}
        {below}
      </View>
    );
  }
  const Avoid = hasKeyboardLibrary ? KeyboardAvoidingView : PlainAvoidingView;
  return (
    <Avoid behavior="padding" style={{ flex: 1 }}>
      {inside}
    </Avoid>
  );
}

const RevealContext = createContext<() => void>(() => {});
/** Inputs call this when they get focus. */
export const useReveal = () => useContext(RevealContext);

/** What a draggable list needs from the scrolling part of the screen it sits in. */
type Scroller = {
  /** Stops the page scrolling while a row is being moved. */
  lock: (on: boolean) => void;
  offset: () => number;
  scrollTo: (y: number) => void;
  /** Top and height of the scrolling area, on the screen. */
  measure: (done: (top: number, height: number) => void) => void;
};
const ScrollerContext = createContext<Scroller>({ lock: () => {}, offset: () => 0, scrollTo: () => {}, measure: () => {} });
export const useScroller = () => useContext(ScrollerContext);

const GAP = 20;

/** The scrolling part of a screen. Keeps the focused input visible above the keyboard. */
/** `hug`: no taller than what is in it, as long as that fits. */
export function KeyboardScroll({ children, onScroll, hug, ...props }: ScrollViewProps & { hug?: boolean }) {
  const room = hug ? ({ flexGrow: 0, flexShrink: 1, flexBasis: 'auto' } as const) : ({ flex: 1 } as const);
  const box = useRef<View>(null);
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [locked, setLocked] = useState(false);
  const [scroller] = useState<Scroller>(() => ({
    lock: setLocked,
    offset: () => offset.current,
    scrollTo: (y) => scroll.current?.scrollTo({ y, animated: false }),
    measure: (done) => box.current?.measureInWindow((_x, top, _w, height) => done(top, height)),
  }));

  const reveal = useCallback(() => {
    clearTimeout(timer.current);
    // Waits until the screen has stopped resizing.
    timer.current = setTimeout(() => {
      if (web) {
        const el = document.activeElement;
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          el.style.scrollMargin = `${GAP}px`;
          el.scrollIntoView({ block: 'nearest' });
        }
        return;
      }
      const input = TextInput.State.currentlyFocusedInput();
      if (!input || !box.current) return;
      box.current.measureInWindow((_x, top, _w, height) => {
        input.measureInWindow((_ix, y, _iw, h) => {
          const below = y + h + GAP - (top + height);
          const above = top + GAP - y;
          const move = above > 0 ? -above : below > 0 ? Math.min(below, -above) : 0;
          if (move) scroll.current?.scrollTo({ y: Math.max(0, offset.current + move), animated: true });
        });
      });
    }, 80);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ScrollerContext.Provider value={scroller}>
    <RevealContext.Provider value={reveal}>
      <View ref={box} style={room} onLayout={reveal} collapsable={false}>
        <ScrollView
          ref={scroll}
          style={room}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          scrollEnabled={!locked}
          onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
            offset.current = e.nativeEvent.contentOffset.y;
            onScroll?.(e);
          }}
          {...props}
        >
          {children}
        </ScrollView>
      </View>
    </RevealContext.Provider>
    </ScrollerContext.Provider>
  );
}
