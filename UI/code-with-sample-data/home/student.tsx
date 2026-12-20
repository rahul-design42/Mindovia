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
  Progress,
  Row,
  Run,
  Screen,
  T,
  Tag,
  Tile,
  TopBar,
} from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 7: Student home */
export default function StudentHomeScreen() {
  return (
    <Screen>
      <TopBar
        eyebrow="Thursday, 17 December"
        title="Hey, Ananya!"
        right={<IconButton icon="bell" label="Notifications, 3 unread" onPress={() => go('notifications')} badge="3" />}
      />
      <Body gap={18}>
        <Card bg={c.yellow} pad={18} lift={5} gap={8}>
          <Tag title="KEEP GOING · MOCK 7" rotate={-3} spaced />
          <T size={26} lh={30} w={800} heading style={{ marginTop: 2 }}>
            Prelims mixed practice
          </T>
          <T size={15} lh={20} w={600}>
            Question 24 of 100 · 1 h 12 min left
          </T>
          <Progress value={23} color={c.pink} label="23 percent" />
          <Button title="Resume exam" dark arrow onPress={() => go('attempt')} style={{ marginTop: 6 }} />
        </Card>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              {"Today's goal"}
            </T>
            <T size={30} lh={36} w={800}>
              {'26'}
              <Run size={18} w={700}>
                {' / 40'}
              </Run>
            </T>
            <T size={14} lh={18} w={600}>
              14 questions to go
            </T>
          </Card>
          <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Homework
            </T>
            <T size={30} lh={36} w={800}>
              {'2'}
              <Run size={18} w={700}>
                {' due'}
              </Run>
            </T>
            <T size={14} lh={18} w={600}>
              Next: tomorrow
            </T>
          </Card>
        </View>
        <Card lift={5} gap={10}>
          <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
            <T size={19} lh={24} w={800} heading>
              Coming up
            </T>
            <Link title="See all" onPress={() => go('calendar')} />
          </Row>
          <Press row gap={12} onPress={() => go('instructions')}>
            <Tile size={46} bg={c.purple}>
              <T size={11} lh={12} w={800}>
                SAT
              </T>
              <T size={18} lh={20} w={800}>
                19
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                GS Paper I full mock
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                9:30 am · 2 hours · Sankalp Institute
              </T>
            </Col>
          </Press>
          <Press row gap={12} onPress={() => go('instructions')}>
            <Tile size={46} bg={c.purple}>
              <T size={11} lh={12} w={800}>
                MON
              </T>
              <T size={18} lh={20} w={800}>
                21
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Reading comprehension sectional
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                6:00 pm · 45 min · Personal
              </T>
            </Col>
          </Press>
          <Press row gap={12} onPress={() => go('homework')}>
            <Tile size={46} bg={c.coral}>
              <Icon name="pencil" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Essay: Is cooperative federalism working?
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Homework · due tomorrow, 9:00 am
              </T>
            </Col>
          </Press>
        </Card>
      </Body>
      <BottomNav active="Home" />
    </Screen>
  );
}
