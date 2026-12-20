import { useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { passwordOk, PasswordRules } from '@/ui/auth';
import { Note, useAction } from '@/ui/data';
import { back, Body, Button, Field, Footer, Header, Screen, T } from '@/ui/kit';
import { c } from '@/ui/theme';

export default function ChangePasswordScreen() {
  const { updateUser } = useAuth();
  const [old, setOld] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      await api.put('/users/password', { oldPassword: old, newPassword: password });
      updateUser({ passwordChangedAt: new Date().toISOString() });
      back();
    });
  return (
    <Screen>
      <Header title="Change password" />
      <Body>
        <Field label="Current password" secure value={old} onChangeText={setOld} autoCapitalize="none" autoComplete="current-password" />
        <Field label="New password" secure value={password} onChangeText={setPassword} autoCapitalize="none" autoComplete="new-password" />
        <Field label="Type it again" secure value={again} onChangeText={setAgain} autoCapitalize="none" autoComplete="new-password" right={null} />
        <PasswordRules password={password} again={again} />
        <T size={14} lh={18} w={600} color={c.soft}>
          Saving signs you out on your other devices.
        </T>
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button title={busy ? 'Saving…' : 'Save new password'} dark arrow flex off={busy || !old || !passwordOk(password, again)} onPress={save} />
      </Footer>
    </Screen>
  );
}
