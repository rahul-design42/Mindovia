import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Col, go, Header, later, Link, Press, Row, Screen, T, Tabs, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 11: Notifications */
export default function NotificationsScreen() {
  return (
    <Screen>
      <Header title="Notifications" right={<Link title="Mark all read" onPress={() => later('Mark all read')} />} />
      <Body>
        <Tabs items={['All', 'Unread 3']} />
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Today
          </T>
        </Row>
        <Press row gap={12} onPress={() => go('result')}>
          <Tile size={46} bg={c.yellow}>
            <Icon name="chart" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Your result is ready
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Prelims mixed practice · Mock 6 · 20 min ago
            </T>
          </Col>
          <View
            accessible
            accessibilityLabel="Unread"
            style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.pink, borderWidth: 2, borderColor: c.ink }}
          />
        </Press>
        <Press row gap={12} onPress={() => go('homework')}>
          <Tile size={46} bg={c.coral}>
            <Icon name="pencil" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Feedback on your essay
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Dr. Iyer gave 7 of 10 · 1 h ago
            </T>
          </Col>
          <View
            accessible
            accessibilityLabel="Unread"
            style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.pink, borderWidth: 2, borderColor: c.ink }}
          />
        </Press>
        <Press row gap={12} onPress={() => go('space')}>
          <Tile size={46} bg={c.purple}>
            <Icon name="building" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              You joined Sankalp Institute
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Request approved · 3 h ago
            </T>
          </Col>
          <View
            accessible
            accessibilityLabel="Unread"
            style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.pink, borderWidth: 2, borderColor: c.ink }}
          />
        </Press>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Earlier
          </T>
        </Row>
        <Press row gap={12} onPress={() => go('calendar')}>
          <Tile size={46} bg={c.blue}>
            <Icon name="horn" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Mock 7 moved to Saturday
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Polity batch B · yesterday
            </T>
          </Col>
        </Press>
        <Press row gap={12} onPress={() => go('inbox')}>
          <Tile size={46} bg={c.green}>
            <Icon name="chat" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Kavya wants to message you
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Message request · yesterday
            </T>
          </Col>
        </Press>
        <Press row gap={12} onPress={() => go('homework')}>
          <Tile size={46}>
            <Icon name="clock" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Homework due soon
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Essay on federalism · Tue
            </T>
          </Col>
        </Press>
        <Press row gap={12} onPress={() => go('library')}>
          <Tile size={46}>
            <Icon name="file" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              New notes in Geography
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Himalayan drainage · Mon
            </T>
          </Col>
        </Press>
      </Body>
    </Screen>
  );
}
