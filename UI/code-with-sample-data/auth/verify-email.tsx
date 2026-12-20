import { useLocalSearchParams } from 'expo-router';

import { CodeInput } from '@/ui/inputs';
import type { ScreenKey } from '@/ui/routes';
import { Icon } from '@/ui/icons';
import { back, Body, Button, Footer, Header, later, Link, replace, Row, Run, Screen, T, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

const HOME: Record<string, ScreenKey> = { teacher: 'teacherHome', institution: 'institutionHome' };

/** Design 4: Verify email */
export default function VerifyEmailScreen() {
  const { role } = useLocalSearchParams<{ role?: string }>();
  return (
    <Screen>
      <Header title="Verify email" />
      <Body top={36} gap={16}>
        <Tile size={92} bg={c.yellow} radius={26} style={{ transform: [{ rotate: '-6deg' }], ...shadow(5) }}>
          <Icon name="mail" size={44} />
        </Tile>
        <T size={30} lh={36} w={800}>
          Check your inbox
        </T>
        <T w={600} color={c.soft}>
          {'We sent a 6-digit code to '}
          <Run w={800}>ananya.k@example.com</Run>
        </T>
        <CodeInput label="6-digit code" initial="4829" numeric />
        <Row gap={6}>
          <Icon name="clock" size={18} />
          <T size={14} lh={18} w={600} color={c.soft} style={{ flexShrink: 1 }}>
            This code works for 9:41 more
          </T>
        </Row>
        <Row gap={20}>
          <Link title="Send a new code" onPress={() => later('Send a new code')} />
          <Link title="Change email" onPress={back} />
        </Row>
      </Body>
      <Footer>
        <Button title="Verify" dark arrow flex onPress={() => replace(HOME[role ?? ''] ?? 'studentHome')} />
      </Footer>
    </Screen>
  );
}
