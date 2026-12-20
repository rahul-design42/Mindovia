import { Body, Button, Card, Chips, Col, Footer, go, Header, Row, Screen, T, Tabs, Toggle } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 15: Practice setup */
export default function PracticeScreen() {
  return (
    <Screen>
      <Header title="Practice" />
      <Body gap={12}>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Subject
          </T>
        </Row>
        <Chips items={['Polity', 'History', 'Geography', 'Economy', 'Environment', 'CSAT']} />
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Topics
          </T>
        </Row>
        <Chips
          items={['All topics', 'Federalism', 'Parliament', 'Fundamental rights', 'Judiciary', 'Local government']}
          multi
          initial={[1, 3]}
          on={c.blue}
        />
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading style={{ flexShrink: 1 }}>
            How many questions?
          </T>
        </Row>
        <Tabs items={['10', '20', '30', '50']} initial={1} />
        <Card lift={4} gap={10}>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Only ones I got wrong</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                22 available in these topics
              </T>
            </Col>
            <Toggle label="Only ones I got wrong" initial />
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Timed</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                1 minute per question
              </T>
            </Col>
            <Toggle label="Timed" />
          </Row>
        </Card>
      </Body>
      <Footer>
        <Button title="Start 20 questions" dark arrow flex onPress={() => go('attempt')} />
      </Footer>
    </Screen>
  );
}
