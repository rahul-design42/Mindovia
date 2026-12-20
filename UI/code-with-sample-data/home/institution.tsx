import { View } from 'react-native';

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
  Screen,
  SpaceBar,
  T,
  Tag,
  Tile,
  TopBar,
} from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 9: Institution admin home */
export default function InstitutionHomeScreen() {
  return (
    <Screen>
      <TopBar
        eyebrow="Institution admin"
        title="Hey, Meenakshi!"
        right={<IconButton icon="bell" label="Notifications, 3 unread" onPress={() => go('notifications')} badge="3" />}
      />
      <SpaceBar
        name="Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj"
        action="Switch"
        onPress={() => go('learn')}
      />
      <Body gap={16}>
        <Card bg={c.yellow} pad={18} lift={5} gap={8}>
          <Tag title="NEEDS YOU" rotate={-3} spaced />
          <T size={26} lh={30} w={800} heading style={{ marginTop: 2 }}>
            7 join requests
          </T>
          <T size={15} lh={20} w={600}>
            The oldest has waited 2 days
          </T>
          <Button title="Review requests" dark arrow onPress={() => go('people')} style={{ marginTop: 6 }} />
        </Card>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Members
            </T>
            <T size={30} lh={36} w={800}>
              248
            </T>
            <T size={14} lh={18} w={600}>
              6 new this week
            </T>
          </Card>
          <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Teachers
            </T>
            <T size={30} lh={36} w={800}>
              12
            </T>
            <T size={14} lh={18} w={600}>
              1 invite pending
            </T>
          </Card>
        </View>
        <Card lift={5} gap={10}>
          <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
            <T size={19} lh={24} w={800} heading>
              Activity
            </T>
            <Link title="See all" onPress={() => go('notifications')} />
          </Row>
          <Press row gap={12} onPress={() => go('space')}>
            <Tile size={44} bg={c.purple} radius={22}>
              <T size={15} lh={17} w={800}>
                RI
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Dr. Iyer published an exam
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                GS Paper I full mock · 1 h ago
              </T>
            </Col>
          </Press>
          <Press row gap={12} onPress={() => go('people')}>
            <Tile size={44} bg={c.coral} radius={22}>
              <T size={15} lh={17} w={800}>
                KR
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Kavya Raghunathan joined
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Geography foundation · 3 h ago
              </T>
            </Col>
          </Press>
          <Press row gap={12} onPress={() => go('classDetail')}>
            <Tile size={44} bg={c.blue} radius={22}>
              <T size={15} lh={17} w={800}>
                SP
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Homework set for Polity batch B
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                By S. Parthasarathy · yesterday
              </T>
            </Col>
          </Press>
        </Card>
      </Body>
      <BottomNav active="Home" />
    </Screen>
  );
}
