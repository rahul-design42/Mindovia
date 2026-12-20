import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Footer, Header, later, Press, Row, Screen, SpaceBar, T, Tabs, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 39: Homework for students */
export default function HomeworkScreen() {
  return (
    <Screen>
      <Header title="Homework" subtitle="Polity batch B" />
      <SpaceBar name="Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj" />
      <Body>
        <Tabs items={['To do 2', 'Submitted 5', 'Checked 4']} />
        <Card bg={c.yellow} pad={16} lift={5} gap={8}>
          <Tag title="DUE TOMORROW, 9:00 AM" rotate={-3} spaced />
          <T size={21} lh={26} w={800}>
            Essay: Is cooperative federalism working?
          </T>
          <T size={15} lh={21} w={600}>
            Write 250 words with at least two examples from the last ten years. Handwritten is fine: upload a clear photo or PDF.
          </T>
          <Row gap={8}>
            <Tag title="10 marks" />
            <Tag title="From Dr. Iyer" />
          </Row>
        </Card>
        <Card lift={5} gap={10}>
          <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
            <T size={19} lh={24} w={800} heading>
              Your work
            </T>
          </Row>
          <Row gap={12}>
            <Tile size={46} bg={c.coral}>
              <Icon name="file" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                federalism-essay.pdf
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                2 pages · added 6:40 pm
              </T>
            </Col>
            <Press label="Remove file" onPress={() => later('Remove file')} style={{ flexDirection: 'row', padding: 8 }}>
              <Icon name="close" size={20} stroke={3} />
            </Press>
          </Row>
          <Button title="Add another file" icon="plus" height={42} onPress={() => later('Add another file')} />
        </Card>
        <Press row gap={12} onPress={() => later('Last time: 7 of 10')}>
          <Tile size={46} bg={c.blue}>
            <Icon name="star" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Last time: 7 of 10
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              “Strong examples. Add the Inter-State Council.”
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
      </Body>
      <Footer>
        <Button title="Submit homework" dark arrow flex onPress={() => later('Submit homework')} />
      </Footer>
    </Screen>
  );
}
