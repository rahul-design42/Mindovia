import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Footer, go, Header, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 28: Attempt history */
export default function AttemptsScreen() {
  return (
    <Screen>
      <Header title="Attempts" subtitle="Prelims mixed practice · Mock 7" />
      <Body>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Best score
            </T>
            <T size={30} lh={36} w={800}>
              121.48
            </T>
            <T size={14} lh={18} w={600}>
              Attempt 3
            </T>
          </Card>
          <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Attempts
            </T>
            <T size={30} lh={36} w={800}>
              3
            </T>
            <T size={14} lh={18} w={600}>
              Since 2 Dec
            </T>
          </Card>
        </View>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            All attempts
          </T>
        </Row>
        <Card pad={[12, 14]} lift={4} gap={8}>
          <Row gap={12}>
            <Tile size={46} bg={c.yellow}>
              <T size={20} w={800}>
                3
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                121.48 of 200
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                17 Dec · 1 h 52 min · 68 right
              </T>
            </Col>
            <Tag title="Best" bg={c.green} style={{ alignSelf: 'center' }} />
          </Row>
        </Card>
        <Card pad={[12, 14]} lift={4} gap={8}>
          <Row gap={12}>
            <Tile size={46}>
              <T size={20} w={800}>
                2
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                106.80 of 200
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                9 Dec · 1 h 58 min · 60 right
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Row>
        </Card>
        <Card pad={[12, 14]} lift={4} gap={8}>
          <Row gap={12}>
            <Tile size={46}>
              <T size={20} w={800}>
                1
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                92.16 of 200
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                2 Dec · 2 h · 54 right
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Row>
        </Card>
        <T size={14} lh={18} w={600} color={c.soft}>
          Every attempt keeps its own answers and solutions.
        </T>
      </Body>
      <Footer>
        <Button title="Attempt again" dark arrow flex onPress={() => go('instructions')} />
      </Footer>
    </Screen>
  );
}
