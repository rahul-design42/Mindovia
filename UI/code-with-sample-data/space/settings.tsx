import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, go, Header, later, Link, Press, Row, Screen, SpaceBar, T, Tile, Toggle } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 44: Institution settings */
export default function SpaceSettingsScreen() {
  return (
    <Screen>
      <Header title="Space settings" />
      <SpaceBar name="Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj" />
      <Body>
        <Card bg={c.yellow} lift={5} gap={4}>
          <T size={14} lh={18} w={600}>
            Join code
          </T>
          <Row gap={12}>
            <T size={32} lh={36} w={800} style={{ flex: 1, minWidth: 0, letterSpacing: 3.84 }}>
              SANK42
            </T>
            <Button title="Copy" icon="copy" height={40} onPress={() => later('Copy')} />
          </Row>
          <Row gap={10}>
            <Link title="Make a new code" onPress={() => later('Make a new code')} />
            <T size={14} lh={18} w={600} style={{ flexShrink: 1 }}>
              The old one stops working
            </T>
          </Row>
        </Card>
        <Card lift={4} gap={6}>
          <T size={17} w={800}>
            Permissions
          </T>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Approve students before they join</T>
            </Col>
            <Toggle label="Approve students before they join" initial />
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Teachers can create exams</T>
            </Col>
            <Toggle label="Teachers can create exams" initial />
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Students can message teachers</T>
            </Col>
            <Toggle label="Students can message teachers" />
          </Row>
        </Card>
        <Press row gap={12} onPress={() => later('Class assignment rule')}>
          <Tile size={46} bg={c.blue}>
            <Icon name="people" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Class assignment rule
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              New students choose their own class
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press row gap={12} onPress={() => go('createInstitution')}>
          <Tile size={46} bg={c.green}>
            <Icon name="pencil" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Name, logo and details
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Coaching centre · Prayagraj
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Button
          title="Delete this institution"
          icon="trash"
          bg={c.coral}
          height={48}
          onPress={() => later('Delete this institution')}
        />
      </Body>
    </Screen>
  );
}
