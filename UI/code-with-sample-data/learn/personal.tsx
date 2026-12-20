import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, go, Header, Link, Press, Row, Run, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 13: Personal learning */
export default function PersonalScreen() {
  return (
    <Screen>
      <Header title="Personal learning" />
      <Body gap={16}>
        <Card bg={c.yellow} pad={18} lift={5} gap={8}>
          <T size={24} lh={28} w={800}>
            Make a new exam
          </T>
          <T size={15} lh={20} w={600}>
            From a PDF, a file, or type it yourself
          </T>
          <Button title="Create exam" dark iconRight="plus" onPress={() => go('createExam')} style={{ marginTop: 6 }} />
        </Card>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Press style={{ flex: 1 }} onPress={() => go('myExams')}>
            <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} style={{ flexGrow: 1 }}>
              <T size={14} lh={18} w={700}>
                My exams
              </T>
              <T size={30} lh={36} w={800}>
                12
              </T>
              <T size={14} lh={18} w={600}>
                2 drafts
              </T>
            </Card>
          </Press>
          <Press style={{ flex: 1 }} onPress={() => go('revision')}>
            <Card bg={c.coral} pad={[12, 14]} radius={18} lift={4} style={{ flexGrow: 1 }}>
              <T size={14} lh={18} w={700}>
                Revision
              </T>
              <T size={30} lh={36} w={800}>
                {'22'}
                <Run size={18} w={700}>
                  {' due'}
                </Run>
              </T>
              <T size={14} lh={18} w={600}>
                14 today
              </T>
            </Card>
          </Press>
        </View>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Press style={{ flex: 1 }} onPress={() => go('practice')}>
            <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} style={{ flexGrow: 1 }}>
              <T size={14} lh={18} w={700}>
                Practice
              </T>
              <T size={30} lh={36} w={800}>
                {'10'}
                <Run size={18} w={700}>
                  {' min'}
                </Run>
              </T>
              <T size={14} lh={18} w={600}>
                Pick a topic and go
              </T>
            </Card>
          </Press>
          <Press style={{ flex: 1 }} onPress={() => go('progress')}>
            <Card bg={c.purple} pad={[12, 14]} radius={18} lift={4} style={{ flexGrow: 1 }}>
              <T size={14} lh={18} w={700}>
                Progress
              </T>
              <T size={30} lh={36} w={800}>
                {'76'}
                <Run size={18} w={700}>
                  {' %'}
                </Run>
              </T>
              <T size={14} lh={18} w={600}>
                Accuracy, 30 days
              </T>
            </Card>
          </Press>
        </View>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Recent attempts
          </T>
          <Link title="See all" onPress={() => go('attempts')} />
        </Row>
        <Press row gap={12} onPress={() => go('result')}>
          <Tile size={46} bg={c.green}>
            <Icon name="check" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Prelims mixed practice · Mock 6
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              121.48 of 200 · yesterday
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press row gap={12} onPress={() => go('result')}>
          <Tile size={46} bg={c.green}>
            <Icon name="check" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Modern history set 3
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              31 of 50 · Monday
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
      </Body>
    </Screen>
  );
}
