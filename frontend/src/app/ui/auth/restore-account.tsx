import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { day, Note, useAction } from '@/ui/data';
import { Body, Button, Card, Footer, Screen, T, Tag } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 6: Restore account */
export default function RestoreAccountScreen() {
  const { user, signOut, updateUser } = useAuth();
  const { busy, error, run } = useAction();
  const restore = () => run(async () => updateUser((await api.post('/account/cancel-delete')).data.data.user));
  return (
    <Screen>
      <Body top={56} gap={18} right={26}>
        <Tag title="DELETION SCHEDULED" bg={c.pink} rotate={-3} spaced />
        <T size={30} lh={36} w={800}>
          {`Your account is set to be deleted on ${day(user?.recoveryEndsAt as string)}`}
        </T>
        <Card bg={c.green} lift={5} gap={10}>
          <T size={19} lh={24} w={800}>
            Everything is still here
          </T>
          <T w={600}>Restore it now and nothing changes.</T>
        </Card>
        <T w={600} color={c.soft}>
          If you do nothing, your account is removed for good on that date.
        </T>
        <Note bad text={error} />
      </Body>
      <Footer column>
        <Button title={busy ? 'Please wait…' : 'Restore my account'} dark arrow off={busy} onPress={restore} />
        <Button title="Keep the deletion and sign out" height={48} off={busy} onPress={signOut} />
      </Footer>
    </Screen>
  );
}
