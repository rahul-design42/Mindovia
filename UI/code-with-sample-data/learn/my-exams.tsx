import { Icon } from '@/ui/icons';
import { Body, Card, Chips, Col, Field, go, Header, IconButton, Press, Row, Screen, T, Tabs, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 14: My exams */
export default function MyExamsScreen() {
  return (
    <Screen>
      <Header
        title="My exams"
        right={<IconButton icon="plus" label="Create exam" onPress={() => go('createExam')} bg={c.yellow} />}
      />
      <Body>
        <Field icon="search" placeholder="Search your exams" />
        <Tabs items={['Published 10', 'Drafts 2']} />
        <Chips items={['All', 'Polity', 'History', 'CSAT']} />
        <Press onPress={() => go('attempt')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Tile size={46} bg={c.yellow}>
                <Icon name="file" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  Prelims mixed practice · Mock 7
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  100 questions · 2 h
                </T>
              </Col>
              <Tag title="In progress" bg={c.yellow} style={{ alignSelf: 'center' }} />
            </Row>
          </Card>
        </Press>
        <Press onPress={() => go('instructions')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Tile size={46} bg={c.blue}>
                <Icon name="file" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  GS Paper I 2024 (imported)
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  100 questions · 2 h · 3 attempts
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Row>
          </Card>
        </Press>
        <Press onPress={() => go('instructions')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Tile size={46} bg={c.green}>
                <Icon name="file" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  Modern history set 3
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  50 questions · 1 h · 1 attempt
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Row>
          </Card>
        </Press>
        <Press onPress={() => go('instructions')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Tile size={46} bg={c.purple}>
                <Icon name="file" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  CSAT comprehension drill
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  20 questions · 30 min · not tried yet
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Row>
          </Card>
        </Press>
        <Press onPress={() => go('instructions')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Tile size={46} bg={c.coral}>
                <Icon name="file" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  Environment and ecology basics
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  40 questions · 45 min · 2 attempts
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Row>
          </Card>
        </Press>
      </Body>
    </Screen>
  );
}
