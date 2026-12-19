import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Col, Field, go, Header, later, Press, Row, Screen, T, Tabs, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 47: Find people and groups */
export default function FindPeopleScreen() {
  return (
    <Screen>
      <Header title="Find people" />
      <Body>
        <Field
          icon="search"
          placeholder="Search by name"
          initial="polity"
          right={
            <Press label="Clear search" onPress={() => later('Clear search')} style={{ flexDirection: 'row', padding: 6 }}>
              <Icon name="close" size={18} stroke={3} />
            </Press>
          }
        />
        <Tabs items={['Everything', 'People', 'Groups']} />
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            People
          </T>
        </Row>
        <Row gap={12}>
          <Tile size={44} bg={c.purple} radius={22}>
            <T size={15} lh={17} w={800}>
              RI
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Dr. Raghavendra Subramanian Iyer
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Teacher · Sankalp Institute
            </T>
          </Col>
          <Button title="Message" height={38} onPress={() => go('conversation')} />
        </Row>
        <Row gap={12}>
          <Tile size={44} bg={c.yellow} radius={22}>
            <T size={15} lh={17} w={800}>
              PD
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Priya Deshpande
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Student · Polity batch B
            </T>
          </Col>
          <Button title="Message" height={38} onPress={() => go('conversation')} />
        </Row>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Groups
          </T>
        </Row>
        <Row gap={12}>
          <Tile size={44} bg={c.green} radius={22}>
            <T size={15} lh={17} w={800}>
              PB
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Polity batch B
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Your class · 43 members
            </T>
          </Col>
          <Button title="Open" bg={c.yellow} height={38} onPress={() => go('conversation')} />
        </Row>
        <Row gap={12}>
          <Tile size={44} bg={c.blue} radius={22}>
            <T size={15} lh={17} w={800}>
              AW
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Polity answer writing circle
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Public group · 118 members
            </T>
          </Col>
          <Button title="Join" height={38} onPress={() => later('Join')} />
        </Row>
        <Row gap={12}>
          <Tile size={44} bg={c.coral} radius={22}>
            <T size={15} lh={17} w={800}>
              PQ
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Polity PYQ discussion
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Public group · 64 members
            </T>
          </Col>
          <Button title="Join" height={38} onPress={() => later('Join')} />
        </Row>
        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            alignItems: 'flex-start',
            paddingVertical: 10,
            paddingHorizontal: 12,
            borderRadius: 14,
            backgroundColor: c.white,
            borderWidth: 2.5,
            borderColor: c.ink,
          }}
        >
          <Icon name="info" size={20} stroke={2.5} />
          <T size={15} lh={20} w={600} style={{ flexShrink: 1 }}>
            People outside your institutions get a message request first.
          </T>
        </View>
      </Body>
    </Screen>
  );
}
