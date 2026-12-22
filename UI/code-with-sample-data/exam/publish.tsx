import { RadioCards } from '@/ui/inputs';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, DashedLine, Footer, go, Header, later, Link, Row, Screen, T, Tile, Toggle } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 23: Publish and share */
export default function PublishScreen() {
  return (
    <Screen>
      <Header title="Publish" subtitle="Prelims mixed practice · Mock 7" />
      <Body gap={12}>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Who can take it?
          </T>
        </Row>
        <RadioCards
          label="Who can take it"
          initial={1}
          items={[
            { icon: 'lock', title: 'Only me', note: 'Private practice' },
            { icon: 'building', title: 'My institution', note: 'Polity batch B · 42 students' },
            { icon: 'globe', title: 'Everyone', note: 'Listed publicly on Mindoviaa' },
          ]}
        />
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            When and how?
          </T>
        </Row>
        <Card lift={4} gap={10}>
          <Row gap={12}>
            <Tile size={46} bg={c.blue}>
              <Icon name="calendar" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Sat 19 Dec, 9:30 am
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Open for 2 hours
              </T>
            </Col>
            <Link title="Change" onPress={() => later('Change')} />
          </Row>
          <DashedLine />
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Allow late entry</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                Up to 15 minutes after the start
              </T>
            </Col>
            <Toggle label="Allow late entry" initial />
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Show results right away</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                If off, you release them later
              </T>
            </Col>
            <Toggle label="Show results right away" />
          </Row>
        </Card>
      </Body>
      <Footer>
        <Button title="Publish exam" dark arrow flex onPress={() => go('submissions')} />
      </Footer>
    </Screen>
  );
}
