import { useState } from 'react';

import api from '@/services/api';
import { passwordOk, PasswordRules, Steps } from '@/ui/auth';
import { Note, useAction } from '@/ui/data';
import { CodeInput } from '@/ui/inputs';
import { back, Body, Button, Field, Footer, Header, Link, replace, Screen, T } from '@/ui/kit';
import { c } from '@/ui/theme';

const STEPS = ['Your email', 'The code', 'New password'];

/** Design 5: Reset password */
export default function ResetPasswordScreen() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const { busy, error, setError, run } = useAction();

  const send = () =>
    run(async () => {
      await api.post('/auth/forgot-password', { email });
      setCode('');
      setStep(2);
    });
  const next = () => {
    if (step === 1) return send();
    if (step === 2) {
      return run(async () => {
        const { data } = (await api.post('/auth/check-reset-code', { email, code })).data;
        setResetToken(data.resetToken);
        setStep(3);
      });
    }
    return run(async () => {
      await api.post('/auth/reset-password', { resetToken, password });
      setStep(4);
    });
  };
  const ready = step === 1 ? /^\S+@\S+\.\S+$/.test(email.trim()) : step === 2 ? code.length === 6 : passwordOk(password, again);

  if (step === 4) {
    return (
      <Screen>
        <Header title="Reset password" onBack={() => replace('signIn')} />
        <Body top={36}>
          <T size={30} lh={36} w={800}>
            Your password is changed
          </T>
          <T w={600} color={c.soft}>
            You were signed out on every device. Sign in with the new password.
          </T>
        </Body>
        <Footer>
          <Button title="Sign in" dark arrow flex onPress={() => replace('signIn')} />
        </Footer>
      </Screen>
    );
  }
  return (
    <Screen>
      <Header
        title="Reset password"
        subtitle={`Step ${step} of 3 · ${STEPS[step - 1]}`}
        onBack={() => {
          setError('');
          if (step > 1) setStep(1);
          else back();
        }}
      />
      <Steps at={step} of={3} />
      {step === 1 ? (
        <Body key="email" top={22}>
          <T size={28} lh={34} w={800}>
            Which email did you sign up with?
          </T>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
          />
          <Note bad text={error} />
        </Body>
      ) : step === 2 ? (
        <Body key="code" top={22}>
          <T size={28} lh={34} w={800}>
            Type the code
          </T>
          <T w={600} color={c.soft}>
            {`If ${email.trim()} has an account, we sent it a 6-digit code. It works for 10 minutes.`}
          </T>
          <CodeInput label="6-digit code" numeric onChange={setCode} />
          <Note bad text={error} />
          <Link title="Send a new code" onPress={() => setStep(1)} style={{ alignSelf: 'flex-start' }} />
        </Body>
      ) : (
        <Body key="password" top={22}>
          <T size={28} lh={34} w={800}>
            Choose a new password
          </T>
          <Field label="New password" secure value={password} onChangeText={setPassword} autoCapitalize="none" autoComplete="new-password" />
          <Field label="Type it again" secure value={again} onChangeText={setAgain} autoCapitalize="none" autoComplete="new-password" right={null} />
          <PasswordRules password={password} again={again} />
          <T size={14} lh={18} w={600} color={c.soft}>
            Saving will sign you out on your other devices.
          </T>
          <Note bad text={error} />
        </Body>
      )}
      <Footer>
        <Button
          title={busy ? 'Please wait…' : ['Send me a code', 'Check the code', 'Save new password'][step - 1]}
          dark
          arrow
          flex
          off={busy || !ready}
          onPress={next}
        />
      </Footer>
    </Screen>
  );
}
