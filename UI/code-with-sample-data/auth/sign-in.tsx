import { Body, Button, Field, Footer, go, Header, Link, replace, Row, Screen, T } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 2: Sign in */
export default function SignInScreen() {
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
        <Field label="Email or username" initial="ananya.k@example.com" />
        <Field label="Password" secure initial="mindoviaa-demo" />
        <Link title="Forgot password?" onPress={() => go('resetPassword')} style={{ alignSelf: 'flex-start' }} />
      </Body>
      <Footer column gap={8}>
        <Button title="Sign in" dark arrow onPress={() => replace('studentHome')} />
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
