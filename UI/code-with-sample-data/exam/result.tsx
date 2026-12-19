import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Footer, go, Header, Progress, Row, Screen, T, Tag } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 26: Result */
export default function ResultScreen() {
  return (
    <Screen>
      <Header title="Result" subtitle="Prelims mixed practice · Mock 7" />
      <Body>
        <Card bg={c.yellow} pad={[16, 18]} lift={5} gap={6}>
          <Tag title="ATTEMPT 3 · YOUR BEST" rotate={-3} spaced />
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <T size={58} lh={58} w={800}>
              121.48
            </T>
            <T size={20} lh={24} w={700}>
              of 200
            </T>
          </View>
          <T size={15} lh={20} w={600}>
            Up 14.68 from attempt 2 · finished in 1 h 52 min
          </T>
        </Card>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Right
            </T>
            <T size={30} lh={36} w={800}>
              68
            </T>
          </Card>
          <Card bg={c.coral} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Wrong
            </T>
            <T size={30} lh={36} w={800}>
              22
            </T>
          </Card>
          <Card pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Skipped
            </T>
            <T size={30} lh={36} w={800}>
              10
            </T>
          </Card>
        </View>
        <Card lift={5} gap={10}>
          <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
            <T size={19} lh={24} w={800} heading>
              By section
            </T>
          </Row>
          <Col gap={4}>
            <Row gap={12}>
              <T size={15} lh={20} w={700} lines={1} style={{ flex: 1, minWidth: 0 }}>
                Polity and governance
              </T>
              <T size={15} lh={20} w={800}>
                21 of 25
              </T>
            </Row>
            <Progress value={84} color={c.green} label="21 of 25 correct" height={10} />
          </Col>
          <Col gap={4}>
            <Row gap={12}>
              <T size={15} lh={20} w={700} lines={1} style={{ flex: 1, minWidth: 0 }}>
                Reading comprehension
              </T>
              <T size={15} lh={20} w={800}>
                17 of 25
              </T>
            </Row>
            <Progress value={68} color={c.green} label="17 of 25 correct" height={10} />
          </Col>
          <Col gap={4}>
            <Row gap={12}>
              <T size={15} lh={20} w={700} lines={1} style={{ flex: 1, minWidth: 0 }}>
                सामान्य अध्ययन (हिंदी)
              </T>
              <T size={15} lh={20} w={800}>
                16 of 25
              </T>
            </Row>
            <Progress value={64} color={c.green} label="16 of 25 correct" height={10} />
          </Col>
          <Col gap={4}>
            <Row gap={12}>
              <T size={15} lh={20} w={700} lines={1} style={{ flex: 1, minWidth: 0 }}>
                Basic numeracy · weakest
              </T>
              <T size={15} lh={20} w={800}>
                14 of 25
              </T>
            </Row>
            <Progress value={56} color={c.coral} label="14 of 25 correct" height={10} />
          </Col>
        </Card>
        <Row gap={6}>
          <Icon name="check" size={16} stroke={3} />
          <T size={14} lh={18} w={600} color={c.soft} style={{ flexShrink: 1 }}>
            22 mistakes added to Revision
          </T>
        </Row>
      </Body>
      <Footer>
        <Button title="Try again" onPress={() => go('instructions')} />
        <Button title="See solutions" dark arrow flex onPress={() => go('solutions')} />
      </Footer>
    </Screen>
  );
}
