import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, go, Header, later, Press, replace, Screen, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 53: Account settings */
export default function AccountScreen() {
  return (
    <Screen>
      <Header title="Account" />
      <Body>
        <Card lift={4} gap={10}>
          <T size={17} w={800}>
            Account
          </T>
          <Press row gap={12} onPress={() => later('ananya.k@example.com')}>
            <Tile size={42} bg={c.blue}>
              <Icon name="mail" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                ananya.k@example.com
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Email
              </T>
            </Col>
            <Tag title="Verified" bg={c.green} style={{ alignSelf: 'center' }} />
          </Press>
          <Press row gap={12} onPress={() => later('@ananya.k')}>
            <Tile size={42} bg={c.purple}>
              <Icon name="person" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                @ananya.k
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Username
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Press>
          <Press row gap={12} onPress={() => later('English and हिंदी')}>
            <Tile size={42}>
              <Icon name="globe" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                English and हिंदी
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Languages
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Press>
        </Card>
        <Card lift={4} gap={10}>
          <T size={17} w={800}>
            Security
          </T>
          <Press row gap={12} onPress={() => go('resetPassword')}>
            <Tile size={42} bg={c.yellow}>
              <Icon name="key" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Change password
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Last changed 3 months ago
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Press>
          <Press row gap={12} onPress={() => replace('welcome')}>
            <Tile size={42}>
              <Icon name="exit" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Sign out of other devices
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                2 other devices
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Press>
        </Card>
        <Card bg={c.coral} lift={4} gap={8}>
          <T size={17} w={800}>
            Delete my account
          </T>
          <T size={14} lh={19} w={600}>
            Your exams, attempts and chats are removed after a waiting period. Until then you can sign in and restore everything.
          </T>
          <Button title="Start deletion" icon="trash" height={42} onPress={() => later('Start deletion')} />
        </Card>
        <Button title="Sign out" icon="exit" height={48} onPress={() => replace('welcome')} />
      </Body>
    </Screen>
  );
}
