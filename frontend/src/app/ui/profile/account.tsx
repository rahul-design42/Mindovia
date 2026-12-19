import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { day, Note, useAction, useLoad } from '@/ui/data';
import { Body, Button, Card, go, Header, MenuRow, Screen, T } from '@/ui/kit';
import { c } from '@/ui/theme';

type Session = { device: string; lastUsedAt: string; current: boolean };

/** Design 53: Account settings */
export default function AccountScreen() {
  const { user } = useAuth();
  const sessions = useLoad<Session[]>('/auth/sessions');
  const { busy, error, run } = useAction();
  const others = sessions.data?.filter((x) => !x.current) ?? [];
  const signOutOthers = () =>
    run(async () => {
      await api.post('/auth/logout-others');
      await sessions.reload();
    });
  return (
    <Screen>
      <Header title="Account" />
      <Body>
        <Card lift={4} gap={10}>
          <T size={17} w={800}>
            Account
          </T>
          <MenuRow icon="mail" bg={c.blue} title={user?.email ?? ''} note="Email" tag="Verified" />
          <MenuRow icon="person" bg={c.purple} title={`@${user?.username ?? ''}`} note="Username" />
        </Card>
        <Card lift={4} gap={10}>
          <T size={17} w={800}>
            Security
          </T>
          <MenuRow
            icon="key"
            bg={c.yellow}
            title="Change password"
            note={user?.passwordChangedAt ? `Last changed ${day(user.passwordChangedAt)}` : 'Not changed since you signed up'}
            onPress={() => go('changePassword')}
          />
          {sessions.data ? (
            <MenuRow
              icon="exit"
              title="Sign out of other devices"
              note={others.length ? others.map((x) => x.device).join(', ') : 'No other devices'}
              onPress={others.length && !busy ? signOutOthers : undefined}
            />
          ) : null}
          <Note bad text={error || sessions.error || ''} />
        </Card>
        <Card bg={c.coral} lift={4} gap={8}>
          <T size={17} w={800}>
            Delete my account
          </T>
          <T size={14} lh={19} w={600}>
            There is a waiting period first. Until it ends you can sign in and restore your account.
          </T>
          <Button title="Start deletion" icon="trash" height={42} onPress={() => go('deleteAccount')} />
        </Card>
      </Body>
    </Screen>
  );
}
