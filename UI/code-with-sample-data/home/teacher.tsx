import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import {
  Body,
  BottomNav,
  Button,
  Card,
  Col,
  go,
  IconButton,
  Link,
  Press,
  Row,
  Run,
  Screen,
  T,
  Tag,
  Tile,
  TopBar,
} from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 8: Teacher home */
export default function TeacherHomeScreen() {
  return (
    <Screen>
      <TopBar
        eyebrow="Thursday, 17 December"
        title="Hey, Dr. Iyer!"
        right={<IconButton icon="bell" label="Notifications, 3 unread" onPress={() => go('notifications')} badge="3" />}
      />
      <Body gap={18}>
        <Card bg={c.yellow} pad={18} lift={5} gap={8}>
          <Tag title="TO EVALUATE" rotate={-3} spaced />
          <T size={26} lh={30} w={800} heading style={{ marginTop: 2 }}>
            18 essays are waiting
          </T>
          <T size={15} lh={20} w={600}>
            Federalism essay · Polity batch B
          </T>
          <Button title="Start evaluating" dark arrow onPress={() => go('evaluate')} style={{ marginTop: 6 }} />
        </Card>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Classes today
            </T>
            <T size={30} lh={36} w={800}>
              2
            </T>
            <T size={14} lh={18} w={600}>
              Next: 10:00 am
            </T>
          </Card>
          <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Drafts
            </T>
            <T size={30} lh={36} w={800}>
              {'2'}
              <Run size={18} w={700}>
                {' exams'}
              </Run>
            </T>
            <T size={14} lh={18} w={600}>
              Not published yet
            </T>
          </Card>
        </View>
        <Card lift={5} gap={10}>
          <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
            <T size={19} lh={24} w={800} heading>
              Latest
            </T>
            <Link title="See all" onPress={() => go('notifications')} />
          </Row>
          <Press row gap={12} onPress={() => go('calendar')}>
            <Tile size={46} bg={c.purple}>
              <Icon name="horn" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Mock 7 moved to Saturday
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Announcement · you · 2 h ago
              </T>
            </Col>
          </Press>
          <Press row gap={12} onPress={() => go('people')}>
            <Tile size={46} bg={c.coral}>
              <Icon name="people" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                3 students want to join
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Polity batch B · waiting for you
              </T>
            </Col>
          </Press>
          <Press row gap={12} onPress={() => go('library')}>
            <Tile size={46} bg={c.blue}>
              <Icon name="file" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Notes: Centre–State relations
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Shared with 42 students · yesterday
              </T>
            </Col>
          </Press>
        </Card>
      </Body>
      <BottomNav active="Home" />
    </Screen>
  );
}
