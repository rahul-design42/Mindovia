import { Icon } from '@/ui/icons';
import { Body, Card, Col, go, Header, IconButton, Link, Press, Row, Screen, SpaceBar, T, Tabs, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 34: Institution space */
export default function SpaceScreen() {
  return (
    <Screen>
      <Header
        title="Your space"
        right={<IconButton icon="bell" label="Space notifications" onPress={() => go('notifications')} />}
      />
      <SpaceBar name="Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj" />
      <Body>
        <Tabs items={['Classes', 'Subjects', 'Exams']} />
        <Press onPress={() => go('calendar')}>
          <Card bg={c.blue} lift={5} gap={6}>
            <Tag title="LATEST" rotate={-3} spaced />
            <T size={18} lh={24} w={800}>
              Mock 7 moved to Saturday, 9:30 am
            </T>
            <T size={14} lh={18} w={600}>
              Dr. Iyer · 2 h ago · Polity batch B
            </T>
          </Card>
        </Press>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Your classes
          </T>
        </Row>
        <Press onPress={() => go('classDetail')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Tile size={46} bg={c.yellow}>
                <Icon name="grad" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  Polity batch B
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  Dr. R. S. Iyer · Mon Wed Fri, 10:00 am
                </T>
              </Col>
              <Tag title="2 due" bg={c.coral} style={{ alignSelf: 'center' }} />
            </Row>
          </Card>
        </Press>
        <Press onPress={() => go('classDetail')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Tile size={46} bg={c.green}>
                <Icon name="grad" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  Geography foundation
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  S. Parthasarathy · Tue Thu, 4:00 pm
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Row>
          </Card>
        </Press>
        <Press onPress={() => go('classDetail')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Tile size={46} bg={c.purple}>
                <Icon name="grad" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  CSAT weekend
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  Meenakshi Sundaram · Sat, 2:00 pm
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Row>
          </Card>
        </Press>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Open exams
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
              9:30 am · 2 hours · 100 questions
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
      </Body>
    </Screen>
  );
}
