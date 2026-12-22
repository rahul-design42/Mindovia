import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import api, { errorText, getCached, setCached } from '@/services/api';

import { Icon, type IconName } from './icons';
import { Body, BottomNav, Button, Card, Header, Row, Screen, T, Tile, TopBar } from './kit';
import { Sketching } from './logo';
import { c } from './theme';

/* ---------- loading and saving ---------- */

function useLoader<D>(path: string | null) {
  const cached = path ? getCached(path) : undefined;
  const [state, setState] = useState<{ path?: string | null; data?: D; error?: string; viewing?: boolean }>(() =>
    cached ? { path, data: cached.data as D, viewing: cached.viewing } : {},
  );
  const latest = useRef(0);
  const reload = useCallback(async () => {
    const mine = ++latest.current;
    if (!path) return;
    try {
      const res = await api.get(path);
      const entry = { data: res.data.data, viewing: res.data.viewing === true };
      setCached(path, entry);
      if (mine === latest.current) setState({ path, data: entry.data, viewing: entry.viewing });
    } catch (e) {
      // Keep what is on screen (or cached) if a refresh fails.
      if (mine === latest.current) {
        const prev = getCached(path);
        setState((s) => ({
          path,
          data: s.path === path ? s.data : (prev?.data as D | undefined),
          viewing: s.path === path ? s.viewing : !!prev?.viewing,
          error: errorText(e),
        }));
      }
    }
  }, [path]);
  const now = state.path === path;
  const fallback = !now && path ? getCached(path) : undefined;
  // viewing: a platform admin looks at somebody else's space. Nothing on the screen can be changed.
  return {
    data: now ? state.data : (fallback?.data as D | undefined),
    error: now ? state.error : undefined,
    viewing: now ? !!state.viewing : !!fallback?.viewing,
    reload,
  };
}
/** Loads from our server each time the screen is opened. Pass null to load nothing. */
export function useLoad<D>(path: string | null) {
  const found = useLoader<D>(path);
  const { reload } = found;
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  return found;
}
/** The same for what stands beside the screens, which are opened and closed while it stays: loads once, and again when `again` changes. */
export function useLoadAlways<D>(path: string | null, again: unknown = 0) {
  const found = useLoader<D>(path);
  const { reload } = found;
  useEffect(() => {
    void reload();
  }, [reload, again]);
  return found;
}

const FRESH_FOR = 50 * 60_000;
/**
 * For a screen with files on it. Links to files stop working after an hour or two, so what is shown is fetched
 * again before that: while the screen stays open, and when the app is opened again after a long time.
 */
export function useFresh(reload: () => Promise<void>) {
  const at = useRef(0);
  useEffect(() => {
    at.current = Date.now();
    const look = () => {
      if (AppState.currentState === 'background' || Date.now() - at.current < FRESH_FOR) return;
      at.current = Date.now();
      void reload();
    };
    const timer = setInterval(look, 60_000);
    const sub = AppState.addEventListener('change', look);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [reload]);
}

/** Runs one action at a time and keeps its error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const running = useRef(false);
  const run = async (work: () => Promise<unknown>) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await work();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

/* ---------- what to show ---------- */

export function Note({ text, bad, icon = bad ? 'flag' : 'info' }: { text: string; bad?: boolean; icon?: IconName }) {
  if (!text) return null;
  return (
    <Card bg={bad ? c.coral : c.white} pad={[10, 12]} radius={14} accessibilityRole={bad ? 'alert' : undefined}>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <Icon name={icon} size={20} stroke={2.5} />
        <T size={15} lh={20} w={600} style={{ flex: 1 }}>
          {text}
        </T>
      </Row>
    </Card>
  );
}

export function Empty({ icon, title, text, action, onPress }: { icon: IconName; title: string; text: string; action?: string; onPress?: () => void }) {
  return (
    <Card pad={18} lift={4} gap={10}>
      <Tile size={46} bg={c.blue}>
        <Icon name={icon} />
      </Tile>
      <T size={19} lh={24} w={800}>
        {title}
      </T>
      <T size={15} lh={21} w={600} color={c.soft}>
        {text}
      </T>
      {action ? <Button title={action} dark arrow onPress={onPress} style={{ marginTop: 4 }} /> : null}
    </Card>
  );
}

/** The logo at work, or the problem with a button to try again. */
export function Waiting({ error, retry }: { error?: string; retry: () => void }) {
  if (!error) return <Sketching style={{ marginTop: 28 }} />;
  return (
    <>
      <Note bad text={error} />
      <Button title="Try again" onPress={retry} />
    </>
  );
}

/** A screen whose feature is not built yet. It shows no invented content. */
export function Soon({ title, icon, text, tab }: { title: string; icon: IconName; text: string; tab?: 'Messages' }) {
  return (
    <Screen>
      {tab ? <TopBar eyebrow="Mindoviaa" title={title} /> : <Header title={title} />}
      <Body top={20}>
        <Empty icon={icon} title="Not ready yet" text={text} />
      </Body>
      {tab ? <BottomNav active={tab} /> : null}
    </Screen>
  );
}

/* ---------- shared shapes and words ---------- */

export type Institution = {
  _id: string;
  name: string;
  institutionType: string;
  city?: string;
  description?: string;
  email?: string;
  phone?: string;
  website?: string;
  address?: string;
  logo?: string;
  status: string;
  reviewNote?: string;
  studentJoinCode?: string;
  teacherJoinCode?: string;
  joinCodeStatus?: string;
  settings?: { studentJoining?: string; teachersCanInvite?: boolean; visibility?: string; showClasses?: boolean; childChat?: boolean };
  myRole?: string | null;
  /** What the person may do here: keys from the server's list of permissions. */
  myPermissions?: string[];
  director?: string;
  banner?: string;
};
/** waitingFor: the institutions that still have to say yes to a request. */
export type Membership = { institution: Institution; role: string; title?: string; state: 'member' | 'requested'; since: string; waitingFor?: string[] };

/** Kinds of institution. A teacher working alone has one of kind SOLO. */
export const SOLO = 'Solo teacher';
export const KINDS = [
  ['Coaching', 'Coaching centre'],
  ['School', 'School'],
  ['College', 'College'],
];

export const isAdmin = (role?: string | null) => role === 'Owner' || role === 'Institution Admin';
export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0].toUpperCase())
    .join('') || '?';
export const day = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
export const today = () => new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
export const TINTS = [c.purple, c.green, c.coral, c.blue, c.yellow];
