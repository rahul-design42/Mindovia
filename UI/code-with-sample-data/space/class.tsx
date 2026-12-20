import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Card, Col, go, Header, Link, Press, Row, Run, Screen, SpaceBar, T, Tabs, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 35: Class detail */
export default function ClassDetailScreen() {
  return (
    <Screen>
      <Header title="Polity batch B" subtitle="Dr. Raghavendra Subramanian Iyer" />
      <SpaceBar name="Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj" />
      <Body>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Next class
            </T>
            <T size={30} lh={36} w={800}>
              {'10:00'}
              <Run size={18} w={700}>
                {' am'}
              </Run>
            </T>
            <T size={14} lh={18} w={600}>
              Fri 18 Dec · Room 4
            </T>
          </Card>
          <Card bg={c.coral} pad={[12, 14]} radius={18} lift={4} flex>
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
        <Tabs items={['Overview', 'Notes', 'Homework', 'People']} />
        <Card lift={5} gap={10}>
          <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
            <T size={19} lh={24} w={800} heading>
              Latest notes
            </T>
            <Link title="All" onPress={() => go('library')} />
          </Row>
          <Press row gap={12} onPress={() => go('library')}>
            <Tile size={46} bg={c.coral}>
              <Icon name="file" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Centre–State relations
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                PDF · 14 pages · yesterday
              </T>
            </Col>
          </Press>
          <Press row gap={12} onPress={() => go('lecture')}>
            <Tile size={46} bg={c.blue}>
              <Icon name="play" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Lecture 12: Emergency provisions
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Video · 48 min · Monday
              </T>
            </Col>
          </Press>
        </Card>
        <Card lift={5} gap={10}>
          <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
            <T size={19} lh={24} w={800} heading>
              Homework
            </T>
            <Link title="All" onPress={() => go('library')} />
          </Row>
          <Press row gap={12} onPress={() => go('homework')}>
            <Tile size={46} bg={c.yellow}>
              <Icon name="pencil" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Essay: Is cooperative federalism working?
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Due tomorrow, 9:00 am
              </T>
            </Col>
            <Tag title="To do" bg={c.yellow} style={{ alignSelf: 'center' }} />
          </Press>
          <Press row gap={12} onPress={() => go('instructions')}>
            <Tile size={46} bg={c.green}>
              <Icon name="check" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Quiz: Parliament basics
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Checked · 9 of 10
              </T>
            </Col>
          </Press>
        </Card>
      </Body>
    </Screen>
  );
}
