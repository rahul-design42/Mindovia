import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, go, Header, Progress, Row, Run, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 17: Progress and weak topics */
export default function ProgressScreen() {
  return (
    <Screen>
      <Header title="Progress" />
      <Body>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Accuracy
            </T>
            <T size={30} lh={36} w={800}>
              {'76'}
              <Run size={18} w={700}>
                {' %'}
              </Run>
            </T>
            <T size={14} lh={18} w={600}>
              Last 30 days
            </T>
          </Card>
          <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Attempts
            </T>
            <T size={30} lh={36} w={800}>
              48
            </T>
            <T size={14} lh={18} w={600}>
              Across 12 exams
            </T>
          </Card>
        </View>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Work on these
          </T>
        </Row>
        <Card lift={4} gap={8}>
          <Row gap={12}>
            <T size={18} w={800} style={{ flex: 1, minWidth: 0 }}>
              Basic numeracy
            </T>
            <T size={18} w={800}>
              56%
            </T>
          </Row>
          <Progress value={56} color={c.coral} label="56 percent correct" height={12} />
          <Row gap={12}>
            <T size={14} lh={18} w={600} color={c.soft} style={{ flex: 1, minWidth: 0 }}>
              14 of 25 right in Mock 6
            </T>
            <Button title="Practise 10" height={38} onPress={() => go('practice')} />
          </Row>
        </Card>
        <Card lift={4} gap={8}>
          <Row gap={12}>
            <T size={18} w={800} style={{ flex: 1, minWidth: 0 }}>
              Modern history
            </T>
            <T size={18} w={800}>
              61%
            </T>
          </Row>
          <Progress value={61} color={c.coral} label="61 percent correct" height={12} />
          <Row gap={12}>
            <T size={14} lh={18} w={600} color={c.soft} style={{ flex: 1, minWidth: 0 }}>
              Dates and movements
            </T>
            <Button title="Practise 10" height={38} onPress={() => go('practice')} />
          </Row>
        </Card>
        <Card lift={4} gap={8}>
          <Row gap={12}>
            <T size={18} w={800} style={{ flex: 1, minWidth: 0 }}>
              Environment
            </T>
            <T size={18} w={800}>
              64%
            </T>
          </Row>
          <Progress value={64} color={c.coral} label="64 percent correct" height={12} />
          <Row gap={12}>
            <T size={14} lh={18} w={600} color={c.soft} style={{ flex: 1, minWidth: 0 }}>
              Conventions and protocols
            </T>
            <Button title="Practise 10" height={38} onPress={() => go('practice')} />
          </Row>
        </Card>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Going well
          </T>
        </Row>
        <Row gap={12}>
          <Tile size={46} bg={c.yellow}>
            <Icon name="star" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Polity and governance
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              84% correct · 5 questions a week keeps it fresh
            </T>
          </Col>
        </Row>
      </Body>
    </Screen>
  );
}
