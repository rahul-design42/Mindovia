import { Icon } from '@/ui/icons';
import {
  Body,
  Button,
  Card,
  Col,
  Field,
  Footer,
  Header,
  later,
  Press,
  Progress,
  Row,
  Screen,
  SpaceBar,
  T,
  Tabs,
  Tile,
} from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 38: Upload a resource */
export default function ShareResourceScreen() {
  return (
    <Screen>
      <Header title="Share a resource" />
      <SpaceBar name="Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj" />
      <Body>
        <Press
          onPress={() => later('Choose a file')}
          style={{
            paddingVertical: 18,
            paddingHorizontal: 16,
            borderRadius: 20,
            borderWidth: 2.5,
            borderColor: c.ink,
            borderStyle: 'dashed',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Tile size={52} bg={c.yellow}>
            <Icon name="upload" />
          </Tile>
          <T size={19} lh={24} w={800}>
            Choose a file
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            PDF, video, image or audio
          </T>
        </Press>
        <Card lift={4} gap={8}>
          <Row gap={12}>
            <Tile size={46} bg={c.coral}>
              <Icon name="file" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Centre-State-relations.pdf
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Uploading · 9 of 14 MB
              </T>
            </Col>
            <Press label="Cancel upload" onPress={() => later('Cancel upload')} style={{ flexDirection: 'row', padding: 8 }}>
              <Icon name="close" size={20} stroke={3} />
            </Press>
          </Row>
          <Progress value={64} color={c.pink} label="64 percent uploaded" height={12} />
        </Card>
        <Field label="Title" initial="Centre–State relations" />
        <Col gap={6}>
          <T size={14} lh={18} w={700}>
            What is it?
          </T>
          <Tabs items={['Notes', 'Lecture', 'Assignment']} />
        </Col>
        <Field label="Share with" initial="Polity batch B · 42 students" right={<Icon name="down" size={20} stroke={2.5} />} />
      </Body>
      <Footer>
        <Button title="Share with class" dark arrow flex onPress={() => later('Share with class')} />
      </Footer>
    </Screen>
  );
}
