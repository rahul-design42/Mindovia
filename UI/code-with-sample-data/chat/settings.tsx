import { Icon } from '@/ui/icons';
import { Body, Card, Col, Header, later, Press, Row, Screen, T, Tile, Toggle } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 50: Chat settings */
export default function ChatSettingsScreen() {
  return (
    <Screen>
      <Header title="Chat settings" />
      <Body>
        <Card lift={4} gap={6}>
          <T size={17} w={800}>
            Privacy
          </T>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Who can message me</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                Everyone else sends a request
              </T>
            </Col>
            <Press
              row
              gap={4}
              onPress={() => later('My institutions')}
              style={{
                height: 36,
                paddingHorizontal: 10,
                borderRadius: 10,
                backgroundColor: c.white,
                borderWidth: 2,
                borderColor: c.ink,
              }}
            >
              <T size={14} w={800}>
                My institutions
              </T>
              <Icon name="down" size={16} stroke={3} />
            </Press>
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Read receipts</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                Others see when you have read
              </T>
            </Col>
            <Toggle label="Read receipts" initial />
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Show when I am online</T>
            </Col>
            <Toggle label="Show when I am online" />
          </Row>
        </Card>
        <Card lift={4} gap={6}>
          <T size={17} w={800}>
            Notifications
          </T>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Direct messages</T>
            </Col>
            <Toggle label="Direct messages" initial />
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Group messages</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                Only mentions and replies
              </T>
            </Col>
            <Toggle label="Group messages" initial />
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Quiet during exams</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                No chat alerts while you attempt
              </T>
            </Col>
            <Toggle label="Quiet during exams" initial />
          </Row>
        </Card>
        <Press row gap={12} onPress={() => later('Muted chats')}>
          <Tile size={46} bg={c.blue}>
            <Icon name="mute" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Muted chats
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              3 chats
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press row gap={12} onPress={() => later('Blocked people')}>
          <Tile size={46} bg={c.coral}>
            <Icon name="block" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Blocked people
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              1 person
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press row gap={12} onPress={() => later('Your reports')}>
          <Tile size={46}>
            <Icon name="flag" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Your reports
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              None open
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
      </Body>
    </Screen>
  );
}
