import { Icon } from '@/ui/icons';
import { Logo } from '@/ui/logo';
import { Body, Button, Card, Col, Footer, go, Link, Row, Screen, T, Tile, useTitle } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Landing } from '@/ui/web/landing';
import { useWide } from '@/ui/wide';

/** Design 1: Welcome */
export default function WelcomeScreen() {
  return useWide() ? <Landing /> : <Welcome />;
}

function Welcome() {
  useTitle('Mindoviaa');
  return (
    <Screen>
      <Body top={44} gap={18} left={22} right={26}>
        <Row gap={14}>
          <Logo size={76} />
          <T size={40} lh={44} w={800}>
            Mindoviaa
          </T>
        </Row>
        <T size={32} lh={36} w={800}>
          Turn any question paper into practice.
        </T>
        <Card bg={c.blue} lift={4} gap={8} style={{ transform: [{ rotate: '-1.5deg' }] }}>
          <Row gap={12}>
            <Tile size={46}>
              <Icon name="file" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Make exams from papers
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Upload a PDF, practise it again and again
              </T>
            </Col>
          </Row>
        </Card>
        <Card bg={c.green} lift={4} gap={8} style={{ transform: [{ rotate: '1deg' }] }}>
          <Row gap={12}>
            <Tile size={46}>
              <Icon name="target" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Find your weak topics
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Mistakes go straight to revision
              </T>
            </Col>
          </Row>
        </Card>
        <Card bg={c.purple} lift={4} gap={8} style={{ transform: [{ rotate: '-1deg' }] }}>
          <Row gap={12}>
            <Tile size={46}>
              <Icon name="building" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Join your class
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Notes, homework and exams from your teacher
              </T>
            </Col>
          </Row>
        </Card>
      </Body>
      <Footer column>
        <Button title="Create account" dark arrow onPress={() => go('signUp')} />
        <Button title="I already have an account" height={48} onPress={() => go('signIn')} />
        <Link title="Have a class code? Sign up first" onPress={() => go('signUp')} style={{ alignSelf: 'center' }} />
      </Footer>
    </Screen>
  );
}
