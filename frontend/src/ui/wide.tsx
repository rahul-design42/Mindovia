import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';

/*
 * What changes when the app is open in a wide browser window. Phones, and narrow windows, keep the phone layout.
 * This file knows nothing of the kit, which uses it.
 */

export const web = Platform.OS === 'web';
const FROM = 1000;
const here = web && typeof window !== 'undefined';
const watch = (changed: () => void) => {
  if (!here) return () => {};
  window.addEventListener('resize', changed);
  return () => window.removeEventListener('resize', changed);
};
const now = () => here && window.innerWidth >= FROM;
/** Is there room for the sidebar and for things side by side? False in pages drawn ahead of time, until the browser takes over. */
export const useWide = () => useSyncExternalStore(watch, now, () => false);

const never = () => () => {};
/** False in pages drawn ahead of time, when the site is built, and in the first drawing in a browser, which has to be the same. Always true on a phone. */
export const useStarted = () => useSyncExternalStore(never, () => true, () => false);

/** How wide the content of a page gets: a form or a text, a page of cards, or all there is. */
export type PageSize = 'form' | 'page' | 'full';
export const WIDTH: Record<PageSize, number | undefined> = { form: 760, page: 1160, full: undefined };
export const PageContext = createContext<PageSize>('form');
export const usePage = () => useContext(PageContext);

/** Where a screen stands: beside the sidebar, beside the picture of the sign-in pages, or by itself. */
export const FrameContext = createContext<'app' | 'auth' | 'bare'>('bare');
export const useFrame = () => useContext(FrameContext);

/** Puts what it holds in the middle, no wider than the page. Nothing on a phone. */
export const usePageStyle = (): ViewStyle | null => {
  const wide = useWide();
  const page = usePage();
  return wide ? { width: '100%', maxWidth: WIDTH[page], alignSelf: 'center', paddingLeft: 32, paddingRight: 32 } : null;
};

let bar: number | undefined;
/** How wide the scrollbar of this browser is. 0 where it lies over the page. */
const barWidth = () => {
  if (bar !== undefined || !here) return bar ?? 0;
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;top:-99px;width:50px;height:50px;overflow-y:scroll';
  document.body.appendChild(box);
  bar = box.offsetWidth - box.clientWidth;
  box.remove();
  return bar;
};
/** The same for what scrolls. It keeps room for a scrollbar on both sides (data-gutter), which is taken off here, so that it stays in line with the title above it. */
export const useScrollPageStyle = (): ViewStyle | null => {
  const page = usePageStyle();
  if (!page) return null;
  const side = barWidth();
  return { ...page, maxWidth: page.maxWidth ? (page.maxWidth as number) - 2 * side : undefined, paddingLeft: 32 - side, paddingRight: 32 - side };
};

/** Cards beside each other, as many as fit; under each other on a phone. `min` is how narrow a card may get. */
export function Grid({
  children,
  min = 320,
  gap = 14,
  fit,
  rows,
  style,
}: {
  children: React.ReactNode;
  min?: number;
  gap?: number;
  /** A few cards share the whole row. */
  fit?: boolean;
  /** Plain rows, without a box around each: the columns stand further apart. */
  rows?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap }, web && ({ display: 'grid', gridTemplateColumns: `repeat(${fit ? 'auto-fit' : 'auto-fill'}, minmax(min(100%, ${min}px), 1fr))`, alignItems: 'start' } as object), rows && { columnGap: 44 }, style]}>
      {children}
    </View>
  );
}

/** A search field and tabs beside each other; under each other on a phone, and where they do not fit. */
export function Filters({ children }: { children: [React.ReactNode, React.ReactNode] }) {
  if (!useWide()) return <>{children}</>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 14 }}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 280, minWidth: 0 }}>{children[0]}</View>
      <View style={{ flexShrink: 1, flexBasis: 570, minWidth: 0 }}>{children[1]}</View>
    </View>
  );
}

/** A form on a wide page of cards does not get as wide as the page. */
export const FORM: ViewStyle = { maxWidth: 720 };

/**
 * Keys that work on the whole screen, with a keyboard. Not while something is typed, and not under a dialog.
 * `on` gets the key and says whether it used it.
 */
export function useKeys(on: (key: string) => boolean | void) {
  const latest = useRef(on);
  useEffect(() => {
    latest.current = on;
  });
  useEffect(() => {
    if (!here) return;
    const press = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement | null;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (at?.closest?.('input, textarea, [contenteditable=true]') || document.querySelector('[aria-modal=true]')) return;
      if (latest.current(e.key)) e.preventDefault();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
}
/** Which option a key stands for: a or 1 is the first. -1 when none. */
export const optionOf = (key: string, options: number) => {
  const i = /^[a-z]$/i.test(key) ? key.toLowerCase().charCodeAt(0) - 97 : /^[1-9]$/.test(key) ? Number(key) - 1 : -1;
  return i < options ? i : -1;
};

/** A main part with something narrower at its right; under each other on a phone. `first`: on a phone the side comes first. */
export function Split({ main, side, gap = 14, width = 340, first }: { main: React.ReactNode; side: React.ReactNode; gap?: number; width?: number; first?: boolean }) {
  const wide = useWide();
  if (!wide) {
    return (
      <>
        {first ? side : main}
        {first ? main : side}
      </>
    );
  }
  if (!side) return <View style={{ gap }}>{main}</View>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 28 }}>
      <View style={{ flex: 1, minWidth: 0, gap }}>{main}</View>
      <View style={{ width, gap }}>{side}</View>
    </View>
  );
}

/** With a mouse, the right button does what holding a finger does on a phone. */
export function RightClick({ on, children, style }: { on?: () => void; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  if (!web || !on) return style ? <View style={style}>{children}</View> : <>{children}</>;
  const props = {
    onContextMenu: (e: { preventDefault: () => void; stopPropagation: () => void }) => {
      e.preventDefault();
      e.stopPropagation();
      on();
    },
  };
  return (
    <View style={style} {...(props as object)}>
      {children}
    </View>
  );
}

/** Marks an element for the code below, and for the styles of app/+html.tsx. */
export const mark = (name: string, on: unknown = true) => (web && on ? ({ dataSet: { [name]: 'yes' } } as object) : null);

/** Enter in a one-line field presses the main button of the screen, as in every form on the web. */
export const enterKey = web
  ? ({
    onKeyDown: (e: KeyboardEvent & { nativeEvent?: KeyboardEvent; currentTarget: HTMLElement }) => {
      const at = e.target as HTMLElement;
      if (e.key !== 'Enter' || e.shiftKey || e.defaultPrevented || e.nativeEvent?.isComposing) return;
      if (!(at instanceof HTMLInputElement) || at.dataset.own) return;
      const main = e.currentTarget.querySelectorAll<HTMLElement>('[data-footer] [data-main]');
      const button = main[main.length - 1];
      if (button && button.getAttribute('aria-disabled') !== 'true') button.click();
    },
  } as object)
  : null;
