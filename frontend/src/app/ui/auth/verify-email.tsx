import { useEffect, useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { deviceName, pending } from '@/ui/auth';
import { Note, useAction } from '@/ui/data';
import { Icon } from '@/ui/icons';
import { CodeInput } from '@/ui/inputs';
import { Body, Button, Footer, Header, Link, replace, Row, Run, Screen, T, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

/** Design 4: Verify email */
export default function VerifyEmailScreen() {
  const { signIn } = useAuth();
  const [code, setCode] = useState('');
  const [sent, setSent] = useState('');
  const { busy, error, run } = useAction();

  useEffect(() => {
    // Opened without a sign-up in progress, e.g. after the app restarted.
    if (!pending.verifyToken) replace('signIn');
  }, []);

  const verify = () =>
    run(async () => {
      const body = { verifyToken: pending.verifyToken, code, device: deviceName() };
      const { data } = (await api.post('/auth/verify-email', body)).data;
      await signIn(data.user, data.token);
      pending.verifyToken = '';
    });
  const resend = () => {
    setSent('');
    return run(async () => {
      await api.post('/auth/resend-code', { verifyToken: pending.verifyToken });
      setSent('We sent a new code. The old one no longer works.');
    });
  };

  return (
    <Screen>
      <Header title="Verify email" onBack={() => replace('signUp')} />
      <Body top={36} gap={16}>
        <Tile size={92} bg={c.yellow} radius={26} style={{ transform: [{ rotate: '-6deg' }], ...shadow(5) }}>
          <Icon name="mail" size={44} />
        </Tile>
        <T size={30} lh={36} w={800}>
          Check your inbox
        </T>
        <T w={600} color={c.soft}>
          {'We sent a 6-digit code to '}
          <Run w={800}>{pending.email}</Run>
        </T>
        <CodeInput label="6-digit code" numeric onChange={setCode} />
        <Row gap={6}>
          <Icon name="clock" size={18} />
          <T size={14} lh={18} w={600} color={c.soft} style={{ flexShrink: 1 }}>
            A code works for 10 minutes. Check your spam folder too.
          </T>
        </Row>
        <Note bad text={error} />
        <Note icon="check" text={error ? '' : sent} />
        <Row gap={20}>
          <Link title="Send a new code" onPress={resend} />
          <Link title="Change email" onPress={() => replace('signUp')} />
        </Row>
      </Body>
      <Footer>
        <Button title={busy ? 'Please wait…' : 'Verify'} dark arrow flex off={busy || code.length < 6} onPress={verify} />
      </Footer>
    </Screen>
  );
}
