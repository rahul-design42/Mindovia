import { useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { deviceName, pending } from '@/ui/auth';
import { Note, useAction } from '@/ui/data';
import { Body, Button, Field, Footer, go, Header, Link, Row, Screen, T } from '@/ui/kit';
import { c } from '@/ui/theme';

// Test accounts, shown in development builds only.
const DEMO = [
  ['Student', 'demo_student'],
  ['Teacher', 'demo_teacher'],
  ['Institution', 'demo_institution'],
];

/** Design 2: Sign in */
export default function SignInScreen() {
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  const ready = !!identifier.trim() && !!password;

  const submit = () => ready && enter(identifier, password);
  const enter = (identifier: string, password: string) =>
    run(async () => {
      const { data } = (await api.post('/auth/login', { identifier, password, device: deviceName() })).data;
      if (data.needsVerification) {
        pending.verifyToken = data.verifyToken;
        pending.email = data.email;
        go('verifyEmail');
        return;
      }
      await signIn(data.user, data.token); // the guard in app/_layout.tsx then opens the right home
    });

  return (
    <Screen>
      <Header title="Sign in" />
      <Body top={28}>
        <T size={32} lh={38} w={800}>
          Welcome back!
        </T>
        <T w={600} color={c.soft}>
          Pick up right where you stopped.
        </T>
        <Field
          label="Email or username"
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          keyboardType="email-address"
        />
        <Field
          label="Password"
          secure
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoComplete="current-password"
          onSubmitEditing={submit}
        />
        <Note bad text={error} />
        <Link title="Forgot password?" onPress={() => go('resetPassword')} style={{ alignSelf: 'flex-start' }} />
        {__DEV__ ? (
          <Row gap={8} style={{ marginTop: 8 }}>
            {DEMO.map(([title, name]) => (
              <Button key={name} title={title} height={44} off={busy} onPress={() => enter(name, 'demo123')} style={{ flex: 1 }} />
            ))}
          </Row>
        ) : null}
      </Body>
      <Footer column gap={8}>
        <Button title={busy ? 'Signing in…' : 'Sign in'} dark arrow off={busy || !ready} onPress={submit} />
        <Row gap={6} style={{ justifyContent: 'center' }}>
          <T size={14} lh={18} w={600} color={c.soft}>
            New here?
          </T>
          <Link title="Create account" onPress={() => go('signUp')} />
        </Row>
      </Footer>
    </Screen>
  );
}
