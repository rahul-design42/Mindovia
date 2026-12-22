import { router, useFocusEffect, usePathname, type Href } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  ScrollView,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';

import { useAuth } from '@/context/AuthContext';

import { Icon, type IconName } from './icons';
import { KeyboardRoom, KeyboardScroll, useKeyboardOpen, useReveal } from './keyboard';
import { homeFor, R, type ScreenKey } from './routes';
import { c, font, shadow, type Weight } from './theme';
import { useCounts } from './live';
import { Above, Below } from './web/things';
import { enterKey, mark, PageContext, type PageSize, useFrame, usePage, usePageStyle, useScrollPageStyle, useWide, web } from './wide';

/* ---------- navigation ---------- */

export const go = (key: ScreenKey, params?: Record<string, string>) => router.push({ pathname: R[key], params } as Href);
export const replace = (key: ScreenKey) => router.replace(R[key] as Href);
// Going to "/" lets the guard in app/_layout.tsx choose the right home for this person.
export const back = () => (router.canGoBack() ? router.back() : replace('welcome'));

/* ---------- text ---------- */

type TProps = {
  children?: React.ReactNode;
  size?: number;
  lh?: number;
  w?: Weight;
  color?: string;
  lines?: number;
  center?: boolean;
  underline?: boolean;
  heading?: boolean;
  style?: StyleProp<TextStyle>;
};
export function T({ children, size = 16, lh = 22, w = 500, color = c.ink, lines, center, underline, heading, style }: TProps) {
  return (
    <Text
      numberOfLines={lines}
      accessibilityRole={heading ? 'header' : undefined}
      style={[
        {
          fontFamily: font[w],
          fontSize: size,
          lineHeight: lh,
          color,
          includeFontPadding: false,
        },
        center && s.center,
        underline && s.underline,
        style,
      ]}
    >
      {children}
    </Text>
  );
}
/** Styled run inside a <T>. Inherits whatever is not set. */
export function Run({
  children,
  size,
  w,
  color,
  onPress,
}: {
  children?: React.ReactNode;
  size?: number;
  w?: Weight;
  color?: string;
  /** Makes it a link inside the text. */
  onPress?: () => void;
}) {
  return <Text accessibilityRole={onPress ? 'link' : undefined} onPress={onPress} style={[size ? { fontSize: size } : null, w ? { fontFamily: font[w] } : null, color ? { color } : null]}>{children}</Text>;
}

/* ---------- layout ---------- */

type BoxProps = ViewProps & { gap?: number; flex?: boolean };
export const Row = ({ gap, flex, style, ...p }: BoxProps) => <View style={[s.row, { gap }, flex && s.fill, style]} {...p} />;
export const Col = ({ gap, flex, style, ...p }: BoxProps) => <View style={[{ gap }, flex && s.fill, style]} {...p} />;

type CardProps = BoxProps & {
  bg?: string;
  pad?: number | [number, number];
  radius?: number;
  lift?: number;
};
export function Card({ bg = c.white, pad = [14, 16], radius = 20, lift = 0, gap, flex, style, ...p }: CardProps) {
  const [v, h] = Array.isArray(pad) ? pad : [pad, pad];
  return (
    <View
      style={[
        s.border,
        {
          backgroundColor: bg,
          borderRadius: radius,
          paddingVertical: v,
          paddingHorizontal: h,
          gap,
        },
        lift > 0 && shadow(lift),
        flex && s.fill,
        style,
      ]}
      {...p}
    />
  );
}

/** Any tappable area. Moves 2px down and right while pressed, as in the design. */
export function Press({
  style,
  label,
  row,
  gap,
  ...p
}: Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  label?: string;
  row?: boolean;
  gap?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={(now) => [row && s.row, { gap }, web && s.moves, style, (now as { hovered?: boolean }).hovered && !p.disabled && s.hovered, now.pressed && s.pressed]}
      {...p}
    />
  );
}

/** Small outlined square or circle that holds an icon, initials or a date. */
export function Tile({ size, bg = c.white, radius = 12, style, ...p }: ViewProps & { size: number; bg?: string; radius?: number }) {
  return (
    <View
      style={[
        s.tile,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: bg,
        },
        style,
      ]}
      {...p}
    />
  );
}

/** One row of a settings or menu card: icon, title, a note under it, and a chevron when it opens something. */
export function MenuRow({
  icon,
  bg,
  title,
  note,
  tag,
  tagBg = c.green,
  onPress,
}: {
  icon: IconName;
  bg?: string;
  title: string;
  note?: string;
  tag?: string;
  tagBg?: string;
  onPress?: () => void;
}) {
  return (
    <Press row gap={12} onPress={onPress} disabled={!onPress} style={{ alignItems: 'center' }}>
      <Tile size={42} bg={bg}>
        <Icon name={icon} />
      </Tile>
      <Col flex>
        <T size={17} w={700} lines={1}>
          {title}
        </T>
        {note ? (
          <T size={14} lh={18} w={600} color={c.soft} lines={1}>
            {note}
          </T>
        ) : null}
      </Col>
      {tag ? <Tag title={tag} bg={tagBg} style={{ alignSelf: 'center' }} /> : null}
      {onPress ? <Icon name="chevron" size={20} stroke={2.5} /> : null}
    </Press>
  );
}

export function DashedLine() {
  const [w, setW] = useState(0);
  return (
    <View style={s.dashed} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <Svg width={w} height={2}>
          <Line x1={0} y1={1} x2={w} y2={1} stroke={c.ink} strokeWidth={2} strokeDasharray="6 4" />
        </Svg>
      )}
    </View>
  );
}

/* ---------- screen frame ---------- */

/** `size`: how wide its content gets in a wide window. Say 'page' for lists and overviews; forms and texts stay narrow. */
export function Screen({ children, size = 'form' }: { children: React.ReactNode; size?: PageSize }) {
  const { top } = useSafeAreaInsets();
  const wide = useWide();
  const auth = useFrame() === 'auth';
  return (
    <PageContext.Provider value={size}>
      <View style={[s.screen, { paddingTop: top }]} {...enterKey}>
        <KeyboardRoom above={wide && auth ? <Above /> : null} below={wide && auth ? <Below /> : null}>
          {children}
        </KeyboardRoom>
      </View>
    </PageContext.Provider>
  );
}

/** The name of the browser tab while this screen is in front. */
export function useTitle(title?: string) {
  useFocusEffect(
    useCallback(() => {
      if (web && title && typeof document !== 'undefined') document.title = title === 'Mindoviaa' ? title : `${title} · Mindoviaa`;
    }, [title]),
  );
}

export function Body({
  children,
  top = 16,
  gap = 14,
  left = 20,
  right = 24,
}: {
  children: React.ReactNode;
  top?: number;
  gap?: number;
  left?: number;
  right?: number;
}) {
  // The page reaches the bottom edge of the phone, so the last thing on it stays clear of the navigation bar.
  const { bottom } = useSafeAreaInsets();
  const page = useScrollPageStyle();
  return (
    <KeyboardScroll
      // In a wide window the buttons of a short form follow it, instead of standing far below.
      hug={!!page}
      showsVerticalScrollIndicator={!!page}
      {...mark('gutter', page)}
      contentContainerStyle={[s.body, { paddingTop: top, paddingLeft: left, paddingRight: right, paddingBottom: 24 + bottom, gap }, page, page && { paddingTop: 24, paddingBottom: 32 }]}
    >
      {children}
    </KeyboardScroll>
  );
}

export function Footer({ children, gap = 12, column }: { children: React.ReactNode; gap?: number; column?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  const typing = useKeyboardOpen();
  const page = usePageStyle();
  const auth = useFrame() === 'auth';
  if (page) {
    return (
      <View style={page} {...mark('footer')}>
        <View style={[s.row, { gap, paddingTop: 12, paddingBottom: 28 }, !auth && s.footerWide, column && s.columnWide]}>{children}</View>
      </View>
    );
  }
  return (
    <View style={[s.footer, { gap, paddingBottom: typing ? 12 : Math.max(22, bottom + 12) }, column && s.column]} {...mark('footer')}>
      {children}
    </View>
  );
}

export function Header({
  title,
  subtitle,
  right,
  onBack = back,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
}) {
  const page = usePageStyle();
  const path = usePathname();
  useTitle(title);
  const top = !!page && onBack === back && IN_SIDEBAR.some((key) => R[key] === path);
  return (
    <View style={[s.header, page, page && { paddingTop: 28 }]}>
      {top ? null : <IconButton icon="back" label="Back" onPress={onBack} />}
      <View style={s.fill}>
        <T size={page ? 30 : 24} lh={page ? 36 : 30} w={800} lines={1} heading>
          {title}
        </T>
        {subtitle ? (
          <T size={14} lh={18} w={600} color={c.soft} lines={1}>
            {subtitle}
          </T>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Pages the sidebar leads to. There is nothing to go back to in a wide window. */
const IN_SIDEBAR: ScreenKey[] = ['myExams', 'practice', 'revision', 'progress', 'notifications', 'space', 'spaceSection', 'adminUsers', 'adminInstitutions', 'adminExams', 'adminModeration', 'adminErrors', 'adminActivity', 'adminSettings'];

/** Large greeting or page title used on the four main tabs. */
export function TopBar({ eyebrow, title, right }: { eyebrow: string; title: string; right?: React.ReactNode }) {
  const page = usePageStyle();
  useTitle(title);
  return (
    <View style={[s.topBar, page, page && { paddingTop: 28 }]}>
      <View style={s.shrink}>
        <T size={14} lh={18} w={600} color={c.soft}>
          {eyebrow}
        </T>
        <T size={page ? 36 : 30} lh={page ? 44 : 36} w={800} heading>
          {title}
        </T>
      </View>
      {right}
    </View>
  );
}

/** Purple strip that says which institution you are in. */
export function SpaceBar({ name, action, onPress, top = 10 }: { name: string; action?: string; onPress?: () => void; top?: number }) {
  const page = usePageStyle();
  const bar = (
    <View style={[s.space, { marginTop: top }, page && { marginLeft: 0, marginRight: 0 }]}>
      <Icon name="building" size={18} />
      <T size={14} lh={18} w={700} lines={1} style={[s.fill, { paddingVertical: 7 }]}>
        {name}
      </T>
      {action && onPress ? (
        <Press style={s.spaceBtn} onPress={onPress}>
          <T size={13} w={800}>
            {action}
          </T>
        </Press>
      ) : null}
    </View>
  );
  return page ? <View style={page}>{bar}</View> : bar;
}

const TABS: { key: ScreenKey; title: string; icon: IconName }[] = [
  { key: 'studentHome', title: 'Home', icon: 'home' },
  { key: 'learn', title: 'Learn', icon: 'book' },
  { key: 'inbox', title: 'Messages', icon: 'chat' },
  { key: 'profile', title: 'Profile', icon: 'person' },
];
export function BottomNav({ active }: { active: 'Home' | 'Learn' | 'Messages' | 'Profile' }) {
  const { bottom } = useSafeAreaInsets();
  const { user } = useAuth();
  const counts = useCounts();
  const wide = useWide();
  // Chats with something new, and requests from strangers.
  const waiting = counts.chats + counts.requests;
  // Leaves the room for what is being typed.
  const typing = useKeyboardOpen();
  // In a wide window the sidebar does this.
  if (typing || wide) return null;
  // For a platform admin the last tab holds settings, not a learner's profile.
  const settings = (t: (typeof TABS)[number]) => t.title === 'Profile' && user?.globalRole === 'Platform Admin';
  // A platform admin finds every space there.
  const spaces = (t: (typeof TABS)[number]) => t.title === 'Learn' && user?.globalRole === 'Platform Admin';
  // An institution account runs one institution, so that is its second tab.
  const place = (t: (typeof TABS)[number]) => t.title === 'Learn' && user?.globalRole === 'Institution Admin';
  return (
    <View style={[s.nav, { height: 76.5 + bottom, paddingBottom: bottom }]} accessibilityRole="tablist">
      {TABS.map((t) => {
        const on = t.title === active;
        return (
          <Pressable
            key={t.key}
            style={s.navItem}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => !on && replace(t.title === 'Home' ? homeFor(user?.globalRole) : place(t) ? 'space' : t.key)}
          >
            <View style={[s.navIcon, on && s.navIconOn]}>
              <Icon
                name={settings(t) ? 'gear' : place(t) || spaces(t) ? 'building' : t.icon}
                size={on ? 20 : 22}
                stroke={on ? 2.5 : 2.25}
                color={on ? c.ink : c.soft}
              />
              {t.title === 'Messages' && waiting ? (
                <View style={s.navBadge}>
                  <T size={11} lh={14} w={800}>
                    {waiting > 99 ? '99+' : waiting}
                  </T>
                </View>
              ) : null}
            </View>
            <T size={13} lh={16} w={on ? 800 : 600} color={on ? c.ink : c.soft}>
              {settings(t) ? 'Settings' : place(t) ? 'Institution' : spaces(t) ? 'Space' : t.title}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- buttons ---------- */

type BtnProps = {
  title: string;
  onPress?: () => void;
  icon?: IconName;
  arrow?: boolean;
  iconRight?: IconName;
  dark?: boolean;
  bg?: string;
  height?: number;
  size?: number;
  radius?: number;
  lift?: number;
  padX?: number;
  flex?: boolean;
  label?: string;
  /** Greyed out and not tappable, e.g. while a request is running. */
  off?: boolean;
  style?: StyleProp<ViewStyle>;
};
export function Button({
  title,
  onPress,
  icon,
  arrow,
  iconRight = arrow ? 'next' : undefined,
  dark,
  bg = c.white,
  height = 52,
  size = dark ? 18 : 16,
  radius = 14,
  lift = 3,
  padX = dark ? 0 : 14,
  flex,
  label,
  off,
  style,
}: BtnProps) {
  return (
    <Press
      {...mark('main', dark)}
      label={label}
      onPress={onPress}
      disabled={off}
      accessibilityState={{ disabled: !!off }}
      style={[
        s.btn,
        { height, borderRadius: radius, paddingHorizontal: padX },
        dark ? s.btnDark : [s.border, { backgroundColor: bg }, lift > 0 && shadow(lift)],
        flex && s.fill,
        off && s.off,
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={20} color={dark ? c.white : c.ink} /> : null}
      <T size={size} w={800} color={dark ? c.white : c.ink} lines={1} style={s.shrink}>
        {title}
      </T>
      {iconRight ? <Icon name={iconRight} size={20} stroke={3} color={dark ? c.yellow : c.ink} /> : null}
    </Press>
  );
}

/** The bell on a home screen, with how many notifications are unread. */
export function Bell() {
  const { notifications } = useCounts();
  // The sidebar of a wide window has it already.
  if (useWide()) return null;
  return (
    <IconButton
      icon="bell"
      label={notifications ? `Notifications, ${notifications} new` : 'Notifications'}
      badge={notifications ? (notifications > 99 ? '99+' : String(notifications)) : undefined}
      onPress={() => go('notifications')}
    />
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  bg = c.white,
  size = 22,
  badge,
  style,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  bg?: string;
  size?: number;
  badge?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Press label={label} onPress={onPress} style={[s.iconBtn, { backgroundColor: bg }, shadow(3), style]}>
      <Icon name={icon} size={size} />
      {badge ? (
        <View style={s.badge}>
          <T size={12} lh={17} w={800} center>
            {badge}
          </T>
        </View>
      ) : null}
    </Press>
  );
}

export function Link({ title, onPress, style }: { title: string; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Press onPress={onPress} style={[s.link, style]}>
      <T size={15} w={700} color={c.link} underline>
        {title}
      </T>
    </Press>
  );
}

/* ---------- small parts ---------- */

export function Tag({
  title,
  bg = c.white,
  rotate,
  spaced,
  style,
}: {
  title: string;
  bg?: string;
  rotate?: number;
  spaced?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.tag, { backgroundColor: bg }, rotate ? { transform: [{ rotate: `${rotate}deg` }] } : null, style]}>
      <T size={13} lh={20} w={800} lines={1} style={spaced ? s.spaced : null}>
        {title}
      </T>
    </View>
  );
}

export function Progress({ value, color, label, height = 16 }: { value: number; color: string; label: string; height?: number }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={[s.progress, { height, borderRadius: height / 2 }]}>
      <View style={[s.progressFill, { width: `${value}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Toggle({ label, initial = false, onChange }: { label: string; initial?: boolean; onChange?: (on: boolean) => void }) {
  const [on, setOn] = useState(initial);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      hitSlop={8}
      onPress={() => {
        setOn(!on);
        onChange?.(!on);
      }}
      style={[s.toggle, { backgroundColor: on ? c.green : c.white }]}
    >
      <View style={[s.knob, { left: on ? 22 : 2 }]} />
    </Pressable>
  );
}

export function Field({
  label,
  icon,
  left,
  right,
  secure,
  initial,
  boxStyle,
  style,
  onFocus,
  ...p
}: Omit<TextInputProps, 'style'> & {
  label?: string;
  icon?: IconName;
  left?: React.ReactNode;
  right?: React.ReactNode;
  secure?: boolean;
  initial?: string;
  boxStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}) {
  const [hidden, setHidden] = useState(true);
  const reveal = useReveal();
  const input = useRef<TextInput>(null);
  // Android swaps the whole keyboard when a field stops being a password field. So a password that is
  // shown stays a password field of the "visible" kind: same keyboard, readable text. Going back,
  // the hidden kind has to be set again by hand, because for React the field never stopped being secure.
  const sameKeyboard = Platform.OS === 'android' && !!secure;
  useEffect(() => {
    if (sameKeyboard && hidden) input.current?.setNativeProps({ secureTextEntry: true });
  }, [sameKeyboard, hidden]);
  return (
    <View style={[s.fieldWrap, style]}>
      {label ? (
        <T size={14} lh={18} w={700}>
          {label}
        </T>
      ) : null}
      {/* The text line is much shorter than the box. A tap anywhere in the box goes to the input;
          otherwise the scrolling area takes it as a tap outside and closes the keyboard. */}
      <Pressable accessible={false} focusable={false} onPress={() => input.current?.focus()} style={[s.border, s.field, p.multiline && s.fieldMulti, boxStyle]}>
        {icon ? <Icon name={icon} size={20} /> : null}
        {left}
        <TextInput
          ref={input}
          defaultValue={initial}
          accessibilityLabel={label ?? p.placeholder}
          placeholderTextColor="#757575"
          style={[s.input, p.multiline && s.inputMulti]}
          onFocus={(e) => {
            reveal();
            onFocus?.(e);
          }}
          {...p}
          {...mark('own', icon === 'search' || !!p.onSubmitEditing)}
          secureTextEntry={sameKeyboard ? true : secure && hidden}
          keyboardType={sameKeyboard && !hidden ? 'visible-password' : p.keyboardType}
        />
        {secure && right !== null ? <Link title={hidden ? 'Show' : 'Hide'} onPress={() => setHidden(!hidden)} /> : right}
      </Pressable>
    </View>
  );
}

/** Bare text input, for rows that draw their own box. */
export function Input({
  label,
  initial,
  center,
  onFocus,
  ...p
}: Omit<TextInputProps, 'style'> & {
  label: string;
  initial?: string;
  center?: boolean;
}) {
  const reveal = useReveal();
  return (
    <TextInput
      defaultValue={initial}
      accessibilityLabel={label}
      placeholderTextColor="#757575"
      style={[s.input, center && s.center]}
      onFocus={(e) => {
        reveal();
        onFocus?.(e);
      }}
      {...p}
    />
  );
}

/** Segmented control. With `scroll` the tabs keep their own width and the strip slides sideways, for more than four. */
export function Tabs({
  items,
  initial = 0,
  onChange,
  scroll,
}: {
  items: string[];
  initial?: number;
  onChange?: (i: number) => void;
  scroll?: boolean;
}) {
  const [at, setAt] = useState(initial);
  const strip = useRef<ScrollView>(null);
  const wide = useWide();
  const page = usePage();
  const tabs = items.map((t, i) => (
    <Pressable
      key={t}
      // Brings the tab the screen opens on into view.
      onLayout={
        scroll && i === initial && i > 0
          ? (e) => strip.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 60), animated: false })
          : undefined
      }
      accessibilityRole="tab"
      accessibilityState={{ selected: i === at }}
      hitSlop={4}
      onPress={() => {
        setAt(i);
        onChange?.(i);
      }}
      style={[s.tab, scroll && s.tabWide, i === at && s.tabOn]}
    >
      <T size={14} w={800} center lines={1} color={i === at ? c.white : c.ink}>
        {t}
      </T>
    </Pressable>
  ));
  if (!scroll) {
    return (
      <View style={[s.border, s.tabs, shadow(3), wide && page !== 'form' && s.tabsWide]} accessibilityRole="tablist">
        {tabs}
      </View>
    );
  }
  return (
    <View style={wide ? undefined : s.tabStrip}>
      <ScrollView
        ref={strip}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.tabStripIn, wide && { paddingLeft: 0, paddingRight: 5 }]}
      >
        <View style={[s.border, s.tabs, shadow(3)]} accessibilityRole="tablist">
          {tabs}
        </View>
      </ScrollView>
    </View>
  );
}

export type BarItem = { title: string; icon: IconName; bg: string };
/**
 * Up to five choices in a box under the header, all in sight, each with its icon; the chosen one is filled with its
 * own colour. It stands between Header and Body, so it stays while the list below it moves.
 */
export function TabBar({ items, at, onChange }: { items: BarItem[]; at: number; onChange: (i: number) => void }) {
  const page = usePageStyle();
  const bar = (
    <View style={[s.border, s.bar, shadow(4), page && s.barWide]} accessibilityRole="tablist">
      {items.map((t, i) => {
        const on = i === at;
        return (
          <Pressable
            key={t.title}
            accessibilityRole="tab"
            accessibilityLabel={t.title}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(i)}
            style={[s.barTab, page && s.barTabWide, i > 0 && s.barNext, on && { backgroundColor: t.bg }]}
          >
            <Icon name={t.icon} size={20} stroke={on ? 2.5 : 2.25} color={on ? c.ink : c.soft} />
            <T size={page ? 15 : 13} lh={18} w={on ? 800 : 700} center lines={1} color={on ? c.ink : c.soft}>
              {t.title}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
  return page ? <View style={page}>{bar}</View> : bar;
}

/** Pill filters. `multi` lets several be on at once. */
export function Chips({
  items,
  initial = [0],
  value,
  multi,
  on = c.yellow,
  children,
  style,
  onPick,
}: {
  items: string[];
  initial?: number[];
  /** Give this to decide the selection from outside; onPick then says what was asked for. */
  value?: number[];
  multi?: boolean;
  on?: string;
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPick?: (selected: number[]) => void;
}) {
  const [own, setOwn] = useState(initial);
  const sel = value ?? own;
  const tap = (i: number) => {
    const next = multi ? (sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i]) : [i];
    setOwn(next);
    onPick?.(next);
  };
  return (
    <View style={[s.chips, style]}>
      {children}
      {items.map((t, i) => {
        const active = sel.includes(i);
        return (
          <Press
            key={t}
            onPress={() => tap(i)}
            accessibilityState={{ selected: active }}
            style={[s.border, s.chip, active && [{ backgroundColor: on }, shadow(3)]]}
          >
            {active ? <Icon name="check" size={16} stroke={3} /> : null}
            <T size={15} w={700}>
              {t}
            </T>
          </Press>
        );
      })}
    </View>
  );
}

type OptionProps = {
  letter: string;
  onPress?: () => void;
  tone?: 'plain' | 'picked' | 'right' | 'wrong';
  icon?: IconName;
  minHeight?: number;
  /** A square letter: several options may be chosen. A round one: only one. */
  square?: boolean;
  children: React.ReactNode;
};
export function Option({ letter, minHeight = 46, onPress, tone = 'plain', icon, square, children }: OptionProps) {
  const bg = {
    plain: c.white,
    picked: c.yellow,
    right: c.green,
    wrong: c.coral,
  }[tone];
  return (
    <Press
      onPress={onPress}
      accessibilityState={{ selected: tone === 'picked' }}
      style={[s.border, s.option, { backgroundColor: bg, minHeight }, tone !== 'plain' && shadow(3)]}
    >
      <Tile size={30} radius={square ? 8 : 15}>
        <T size={15} lh={18} w={800}>
          {letter}
        </T>
      </Tile>
      <View style={s.fill}>
        {typeof children === 'string' ? (
          <T size={17} lh={24} w={600}>
            {children}
          </T>
        ) : (
          children
        )}
      </View>
      {icon ? <Icon name={icon} size={20} stroke={3} /> : null}
    </Press>
  );
}

/** Answer options where one can be picked. */
export function OptionList({ options, initial, onPick }: { options: string[]; initial?: number; onPick?: (i: number) => void }) {
  const [at, setAt] = useState(initial);
  return (
    <View style={s.options}>
      {options.map((o, i) => (
        <Option
          key={o}
          letter={'abcdefgh'[i]}
          tone={i === at ? 'picked' : 'plain'}
          icon={i === at ? 'check' : undefined}
          onPress={() => {
            setAt(i);
            onPick?.(i);
          }}
        >
          {o}
        </Option>
      ))}
    </View>
  );
}

/* ---------- styles ---------- */

const s = StyleSheet.create({
  center: { textAlign: 'center' },
  underline: { textDecorationLine: 'underline' },
  spaced: { letterSpacing: 0.52 },
  row: { flexDirection: 'row', alignItems: 'center' },
  column: { flexDirection: 'column' },
  fill: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  border: { borderWidth: 2.5, borderColor: c.ink, backgroundColor: c.white },
  moves: { transitionProperty: 'transform, background-color', transitionDuration: '90ms' } as ViewStyle,
  hovered: { transform: [{ translateX: -1 }, { translateY: -1 }] },
  footerWide: { width: '100%', maxWidth: 440, alignSelf: 'flex-end' },
  columnWide: { flexDirection: 'column', alignItems: 'stretch' },
  pressed: { transform: [{ translateX: 2 }, { translateY: 2 }] },
  dashed: { height: 2, opacity: 0.25 },
  screen: { flex: 1, backgroundColor: c.cream },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 18,
    paddingLeft: 20,
    paddingRight: 24,
  },
  tile: {
    flexShrink: 0,
    borderWidth: 2,
    borderColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  options: { gap: 8 },
  body: { flexGrow: 1, paddingBottom: 24 },
  footer: {
    flexDirection: 'row',
    paddingTop: 12,
    paddingLeft: 20,
    paddingRight: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 16,
    paddingLeft: 20,
    paddingRight: 24,
  },
  space: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 20,
    marginRight: 24,
    paddingVertical: 4,
    paddingRight: 6,
    paddingLeft: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: c.ink,
    backgroundColor: c.purple,
  },
  spaceBtn: {
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: c.ink,
    backgroundColor: c.white,
    justifyContent: 'center',
  },
  nav: {
    flexDirection: 'row',
    backgroundColor: c.white,
    borderTopWidth: 2.5,
    borderColor: c.ink,
  },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  navIcon: {
    width: 54,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navIconOn: { backgroundColor: c.yellow, borderWidth: 2, borderColor: c.ink },
  navBadge: {
    position: 'absolute',
    top: -6,
    right: -8,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: c.ink,
    backgroundColor: c.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  off: { opacity: 0.45 },
  btnDark: { backgroundColor: c.ink },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2.5,
    borderColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -8.5,
    right: -8.5,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: c.ink,
    backgroundColor: c.pink,
  },
  link: { minHeight: 32, justifyContent: 'center' },
  tag: {
    alignSelf: 'flex-start',
    flexShrink: 0,
    paddingVertical: 1,
    paddingHorizontal: 10,
    borderRadius: 99,
    borderWidth: 2,
    borderColor: c.ink,
  },
  progress: {
    borderWidth: 2.5,
    borderColor: c.ink,
    backgroundColor: c.white,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRightWidth: 2.5, borderColor: c.ink },
  toggle: {
    width: 50,
    height: 30,
    borderRadius: 15,
    borderWidth: 2.5,
    borderColor: c.ink,
  },
  knob: {
    position: 'absolute',
    top: 2,
    width: 21,
    height: 21,
    borderRadius: 10.5,
    backgroundColor: c.ink,
  },
  fieldWrap: { gap: 4 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 50,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  // A box of several lines has no fixed height: it starts at its minimum and grows with the text.
  // A fixed height next to a taller minimum makes Android place what follows on top of the box.
  fieldMulti: { height: 'auto', minHeight: 50, alignItems: 'flex-start', paddingVertical: 10 },
  input: {
    flex: 1,
    minWidth: 0,
    padding: 0,
    fontFamily: font[600],
    fontSize: 16,
    color: c.ink,
    outlineWidth: 0,
  },
  inputMulti: {
    alignSelf: 'stretch',
    fontFamily: font[500],
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  tabs: { flexDirection: 'row', gap: 2, padding: 3, borderRadius: 14 },
  tab: {
    flex: 1,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabOn: { backgroundColor: c.ink },
  bar: { flexDirection: 'row', marginTop: 14, marginLeft: 10, marginRight: 14, borderRadius: 18, overflow: 'hidden', backgroundColor: c.white },
  barWide: { marginTop: 18, marginLeft: 0, marginRight: 4 },
  // As wide as its word needs, and an equal share of what is left.
  barTab: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', height: 58, gap: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1 },
  barTabWide: { flexBasis: 0, height: 50, flexDirection: 'row', gap: 8 },
  barNext: { borderLeftWidth: 2, borderColor: c.ink },
  tabWide: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', paddingHorizontal: 16 },
  tabsWide: { width: '100%', maxWidth: 560 },
  tabStrip: { marginTop: 10 },
  tabStripIn: { paddingLeft: 20, paddingRight: 24, paddingBottom: 6 },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 46,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  math: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  frac: { alignItems: 'center', marginHorizontal: 3 },
  fracTop: { paddingHorizontal: 4, borderBottomWidth: 2, borderColor: c.ink },
  root: {
    borderTopWidth: 2,
    borderColor: c.ink,
    paddingTop: 2,
    justifyContent: 'center',
  },
});
