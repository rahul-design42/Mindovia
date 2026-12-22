import { usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import api, { setMaintenanceHandler } from '@/services/api';

import { APP_VERSION } from './errors';
import { Icon } from './icons';
import { Button, Card, go, Link, T, Tile } from './kit';
import { R } from './routes';
import { c } from './theme';

/*
 * What the server says about the app as a whole: closed for maintenance, or this copy too old to go on.
 * Asked when the app opens and each time it comes back to the front. Platform admins hold both switches
 * (Platform settings); they are never shut out by maintenance.
 */

export type AppStatus = { maintenance: boolean; message: string; mustUpdate: boolean; storeUrl: string; supportEmail: string };
const StatusContext = createContext<{ status: AppStatus | null; check: () => void }>({ status: null, check: () => {} });
export const useAppStatus = () => useContext(StatusContext).status;

export function StatusProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AppStatus | null>(null);
  const check = useCallback(() => {
    api
      .get(`/app/status?version=${encodeURIComponent(APP_VERSION)}`)
      .then((r) => setStatus(r.data.data))
      // Unreachable is not closed: the screens say so themselves.
      .catch(() => {});
  }, []);
  useEffect(() => {
    check();
    // A request was refused because the app has just been closed.
    setMaintenanceHandler(check);
    const app = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => {
      setMaintenanceHandler(null);
      app.remove();
    };
  }, [check]);
  return <StatusContext.Provider value={{ status, check }}>{children}</StatusContext.Provider>;
}

/** Covers the app while it may not be used. Drawn over every screen by the root layout. */
export function Gate() {
  const { status, check } = useContext(StatusContext);
  const { user } = useAuth();
  const path = usePathname();
  if (!status) return null;
  const admin = user?.globalRole === 'Platform Admin';
  // An admin who is signed out must still reach the sign-in screen.
  const closed = status.maintenance && !admin && !(!user && path === R.signIn);
  if (!status.mustUpdate && !closed) return null;
  return (
    <View style={s.cover} accessibilityViewIsModal>
      <Card pad={22} lift={6} gap={12} style={s.card}>
        <Tile size={52} bg={status.mustUpdate ? c.yellow : c.blue}>
          <Icon name={status.mustUpdate ? 'download' : 'clock'} />
        </Tile>
        <T size={26} lh={32} w={800} heading>
          {status.mustUpdate ? 'Update Mindoviaa' : 'Back soon'}
        </T>
        <T size={16} lh={23} w={600} color={c.soft}>
          {status.mustUpdate
            ? 'This version is too old to go on. Get the new one to continue.'
            : status.message || 'Mindoviaa is being updated. Please come back in a little while.'}
        </T>
        {status.mustUpdate ? (
          status.storeUrl ? (
            <Button title="Update" dark arrow onPress={() => void Linking.openURL(status.storeUrl)} />
          ) : null
        ) : (
          <Button title="Try again" dark onPress={check} />
        )}
        {closed && !status.mustUpdate && !user ? <Link title="Sign in" onPress={() => go('signIn')} style={{ alignSelf: 'center' }} /> : null}
      </Card>
    </View>
  );
}

const s = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, backgroundColor: c.cream, justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 440, alignSelf: 'center' },
});
