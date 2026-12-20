import { Body, Button, Card, Col, Footer, Header, later, Row, Screen, SpaceBar, T, Tabs, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 43: Members and join requests */
export default function PeopleScreen() {
  return (
    <Screen>
      <Header title="People" />
      <SpaceBar name="Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj" />
      <Body>
        <Tabs items={['Requests 7', 'Members 248', 'Teachers 12']} />
        <Card pad={[12, 14]} lift={4} gap={10}>
          <Row gap={12}>
            <Tile size={44} bg={c.purple} radius={22}>
              <T size={15} lh={17} w={800}>
                TB
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Thiruvengadam Balasubramanian Iyengar
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Wants Polity batch B · 2 days ago
              </T>
            </Col>
          </Row>
          <Row gap={10}>
            <Button title="Decline" height={42} flex onPress={() => later('Decline')} />
            <Button title="Approve" icon="check" bg={c.green} height={42} flex onPress={() => later('Approve')} />
          </Row>
        </Card>
        <Card pad={[12, 14]} lift={4} gap={10}>
          <Row gap={12}>
            <Tile size={44} bg={c.coral} radius={22}>
              <T size={15} lh={17} w={800}>
                ZR
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Zoya Fatima Rizvi
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Wants Geography foundation · yesterday
              </T>
            </Col>
          </Row>
          <Row gap={10}>
            <Button title="Decline" height={42} flex onPress={() => later('Decline')} />
            <Button title="Approve" icon="check" bg={c.green} height={42} flex onPress={() => later('Approve')} />
          </Row>
        </Card>
        <Card pad={[12, 14]} lift={4} gap={10}>
          <Row gap={12}>
            <Tile size={44} bg={c.blue} radius={22}>
              <T size={15} lh={17} w={800}>
                AM
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Arjun Mehta
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                No class chosen · today, 11:20 am
              </T>
            </Col>
          </Row>
          <Row gap={10}>
            <Button title="Decline" height={42} flex onPress={() => later('Decline')} />
            <Button title="Approve" icon="check" bg={c.green} height={42} flex onPress={() => later('Approve')} />
          </Row>
        </Card>
        <T size={14} lh={18} w={600} color={c.soft}>
          4 more requests below
        </T>
      </Body>
      <Footer>
        <Button title="Approve all 7" icon="check" flex onPress={() => later('Approve all 7')} />
      </Footer>
    </Screen>
  );
}
