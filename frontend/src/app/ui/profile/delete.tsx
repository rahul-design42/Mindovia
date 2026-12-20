import { useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { CheckLine } from '@/ui/inputs';
import { Body, Button, Field, Footer, Header, Screen, T } from '@/ui/kit';
import { c } from '@/ui/theme';

type Info = { recoveryDays: number; ownedInstitutions: { _id: string; name: string }[] };

export default function DeleteAccountScreen() {
  const { updateUser } = useAuth();
  const { data, error: loadError, reload } = useLoad<Info>('/account/deletion-info');
  const [password, setPassword] = useState('');
  const [close, setClose] = useState(false);
  const { busy, error, run } = useAction();
  const owned = data?.ownedInstitutions ?? [];
  const remove = () =>
    run(async () => {
      await api.post('/account/delete', { password, institutionAction: owned.length ? 'close' : undefined });
      // The guard then opens the restore screen, which shows the date.
      updateUser((await api.get('/users/profile')).data.data);
    });
  return (
    <Screen>
      <Header title="Delete my account" />
      <Body>
        {!data ? (
          <Waiting error={loadError} retry={reload} />
        ) : (
          <>
            <T size={28} lh={34} w={800}>
              {`Your account is removed after ${data.recoveryDays} days`}
            </T>
            <T w={600} color={c.soft}>
              Until then you can sign in and restore it. After that it cannot be brought back.
            </T>
            {owned.length ? (
              <>
                <Note bad text={`You own ${owned.map((i) => i.name).join(', ')}. It closes too, for everyone in it.`} />
                <CheckLine title="Yes, close it as well" on={close} onChange={setClose} />
              </>
            ) : null}
            <Field label="Your password" secure value={password} onChangeText={setPassword} autoCapitalize="none" autoComplete="current-password" />
            <Note bad text={error} />
          </>
        )}
      </Body>
      <Footer>
        <Button
          title={busy ? 'Please wait…' : 'Delete my account'}
          icon="trash"
          bg={c.coral}
          flex
          off={busy || !data || !password || (owned.length > 0 && !close)}
          onPress={remove}
        />
      </Footer>
    </Screen>
  );
}
