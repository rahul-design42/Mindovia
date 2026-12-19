import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, go, Header, IconButton, later, Link, Press, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 52: Educator profile */
export default function EducatorScreen() {
  return (
    <Screen>
      <Header title="Educator" right={<IconButton icon="more" label="More options" onPress={() => later('More options')} />} />
      <Body gap={16}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
          <Tile size={68} bg={c.purple} radius={34}>
            <T size={24} lh={27} w={800}>
              RI
            </T>
          </Tile>
          <Col gap={6} flex>
            <T size={20} lh={25} w={800}>
              Dr. Raghavendra Subramanian Iyer
            </T>
            <Row gap={6}>
              <Tag title="Teacher" bg={c.blue} />
              <Tag title="Polity" />
            </Row>
          </Col>
        </View>
        <T size={15} lh={21} w={600} color={c.soft}>
          Teaches Polity for UPSC and state services at Sankalp Institute. Posts an answer-writing drill every Sunday.
        </T>
        <Button title="Message" dark iconRight="chat" height={48} onPress={() => go('conversation')} />
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Card bg={c.yellow} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Public exams
            </T>
            <T size={30} lh={36} w={800}>
              14
            </T>
          </Card>
          <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Classes
            </T>
            <T size={30} lh={36} w={800}>
              4
            </T>
            <T size={14} lh={18} w={600}>
              At 1 institution
            </T>
          </Card>
        </View>
        <Card lift={5} gap={10}>
          <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
            <T size={19} lh={24} w={800} heading>
              Public exams
            </T>
            <Link title="See all" onPress={() => later('See all')} />
          </Row>
          <Press row gap={12} onPress={() => go('instructions')}>
            <Tile size={46} bg={c.blue}>
              <Icon name="file" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Polity practice set 4
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                25 questions · 30 min
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Press>
          <Press row gap={12} onPress={() => go('instructions')}>
            <Tile size={46} bg={c.blue}>
              <Icon name="file" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Parliament and its committees
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                40 questions · 45 min
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Press>
          <Press row gap={12} onPress={() => go('instructions')}>
            <Tile size={46} bg={c.blue}>
              <Icon name="file" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Fundamental rights drill
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                30 questions · 30 min
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Press>
        </Card>
      </Body>
    </Screen>
  );
}
