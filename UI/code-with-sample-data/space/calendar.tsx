import { View } from 'react-native';

import { Body, Card, Col, Header, later, Press, Row, Screen, SpaceBar, T, Tabs, Tag, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

/** Design 42: Announcements and calendar */
export default function CalendarScreen() {
  return (
    <Screen>
      <Header title="This week" />
      <SpaceBar name="Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj" />
      <Body gap={12}>
        <Tabs items={['Calendar', 'Announcements 3']} />
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <Press
            label="M 14 December"
            onPress={() => later('M 14 December')}
            style={{
              flex: 1,
              minWidth: 0,
              height: 66,
              borderRadius: 14,
              borderWidth: 2.5,
              borderColor: 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
            }}
          >
            <T size={12} lh={14} w={700} color={c.soft}>
              M
            </T>
            <T size={18} lh={20} w={800}>
              14
            </T>
            <View style={{ width: 9, height: 9, borderRadius: 3, borderWidth: 1.5, borderColor: 'transparent' }} />
          </Press>
          <Press
            label="T 15 December"
            onPress={() => later('T 15 December')}
            style={{
              flex: 1,
              minWidth: 0,
              height: 66,
              borderRadius: 14,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
            }}
          >
            <T size={12} lh={14} w={700} color={c.soft}>
              T
            </T>
            <T size={18} lh={20} w={800}>
              15
            </T>
            <View
              style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: c.pink, borderWidth: 1.5, borderColor: c.ink }}
            />
          </Press>
          <Press
            label="W 16 December"
            onPress={() => later('W 16 December')}
            style={{
              flex: 1,
              minWidth: 0,
              height: 66,
              borderRadius: 14,
              borderWidth: 2.5,
              borderColor: 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
            }}
          >
            <T size={12} lh={14} w={700} color={c.soft}>
              W
            </T>
            <T size={18} lh={20} w={800}>
              16
            </T>
            <View style={{ width: 9, height: 9, borderRadius: 3, borderWidth: 1.5, borderColor: 'transparent' }} />
          </Press>
          <Press
            label="T 17 December"
            onPress={() => later('T 17 December')}
            style={{
              flex: 1,
              minWidth: 0,
              height: 66,
              borderRadius: 14,
              backgroundColor: c.yellow,
              borderWidth: 2.5,
              borderColor: c.ink,
              ...shadow(3),
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
            }}
          >
            <T size={12} lh={14} w={700} color={c.soft}>
              T
            </T>
            <T size={18} lh={20} w={800}>
              17
            </T>
            <View
              style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: c.pink, borderWidth: 1.5, borderColor: c.ink }}
            />
          </Press>
          <Press
            label="F 18 December"
            onPress={() => later('F 18 December')}
            style={{
              flex: 1,
              minWidth: 0,
              height: 66,
              borderRadius: 14,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
            }}
          >
            <T size={12} lh={14} w={700} color={c.soft}>
              F
            </T>
            <T size={18} lh={20} w={800}>
              18
            </T>
            <View
              style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: c.pink, borderWidth: 1.5, borderColor: c.ink }}
            />
          </Press>
          <Press
            label="S 19 December"
            onPress={() => later('S 19 December')}
            style={{
              flex: 1,
              minWidth: 0,
              height: 66,
              borderRadius: 14,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
            }}
          >
            <T size={12} lh={14} w={700} color={c.soft}>
              S
            </T>
            <T size={18} lh={20} w={800}>
              19
            </T>
            <View
              style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: c.pink, borderWidth: 1.5, borderColor: c.ink }}
            />
          </Press>
          <Press
            label="S 20 December"
            onPress={() => later('S 20 December')}
            style={{
              flex: 1,
              minWidth: 0,
              height: 66,
              borderRadius: 14,
              borderWidth: 2.5,
              borderColor: 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
            }}
          >
            <T size={12} lh={14} w={700} color={c.soft}>
              S
            </T>
            <T size={18} lh={20} w={800}>
              20
            </T>
            <View style={{ width: 9, height: 9, borderRadius: 3, borderWidth: 1.5, borderColor: 'transparent' }} />
          </Press>
        </View>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading style={{ flexShrink: 1 }}>
            Today, Thu 17 Dec
          </T>
        </Row>
        <Row gap={12}>
          <Tile size={46} bg={c.blue}>
            <T size={13} lh={14} w={800} center>
              10:00
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Polity batch B
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Class · Room 4 · Dr. Iyer
            </T>
          </Col>
        </Row>
        <Row gap={12}>
          <Tile size={46} bg={c.green}>
            <T size={13} lh={14} w={800} center>
              4:00
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Doubt-clearing session
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Online · Geography foundation
            </T>
          </Col>
        </Row>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Next
          </T>
        </Row>
        <Row gap={12}>
          <Tile size={46} bg={c.coral}>
            <T size={11} lh={12} w={800}>
              FRI
            </T>
            <T size={18} lh={20} w={800}>
              18
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Essay due, 9:00 am
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Homework · Polity batch B
            </T>
          </Col>
        </Row>
        <Row gap={12}>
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
              Exam · 9:30 am · 2 hours
            </T>
          </Col>
        </Row>
        <Card bg={c.blue} pad={[12, 14]} lift={4} gap={4}>
          <Tag title="PINNED" rotate={-3} spaced />
          <T size={17} w={800}>
            Mock 7 moved to Saturday, 9:30 am
          </T>
          <T size={14} lh={18} w={600}>
            Dr. Iyer · 2 h ago
          </T>
        </Card>
      </Body>
    </Screen>
  );
}
