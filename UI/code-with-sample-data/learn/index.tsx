import { Icon } from '@/ui/icons';
import { Body, BottomNav, Card, Col, go, Press, Row, Screen, T, Tag, Tile, TopBar } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 12: Learn hub */
export default function LearnScreen() {
  return (
    <Screen>
      <TopBar eyebrow="Your spaces" title="Learn" />
      <Body gap={16}>
        <Card bg={c.yellow} pad={16} lift={5} gap={12}>
          <Press row gap={12} onPress={() => go('personal')}>
            <Tile size={46}>
              <Icon name="target" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Personal learning
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                12 exams · 22 questions to revise
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Press>
          <Row gap={8}>
            <Tag title="14 due today" />
            <Tag title="1 exam in progress" />
          </Row>
        </Card>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading style={{ flexShrink: 1 }}>
            Your institutions
          </T>
        </Row>
        <Card lift={4} gap={8}>
          <Press row gap={12} onPress={() => go('space')}>
            <Tile size={44} bg={c.purple} radius={22}>
              <T size={15} lh={17} w={800}>
                SI
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Student · 3 classes · 2 homework due
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Press>
        </Card>
        <Card lift={4} gap={8}>
          <Press row gap={12} onPress={() => go('space')}>
            <Tile size={44} bg={c.green} radius={22}>
              <T size={15} lh={17} w={800}>
                VA
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Vidya Academy for Humanities
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Student · 1 class
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Press>
        </Card>
        <Card lift={4} gap={8}>
          <Press row gap={12} onPress={() => go('institutionStatus')}>
            <Tile size={44} bg={c.coral} radius={22}>
              <T size={15} lh={17} w={800}>
                NC
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Narmada Coaching Centre
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Request sent · waiting for approval
              </T>
            </Col>
            <Tag title="Pending" bg={c.yellow} style={{ alignSelf: 'center' }} />
          </Press>
        </Card>
        <Press
          row
          gap={12}
          onPress={() => go('joinCode')}
          style={{
            paddingVertical: 12,
            paddingHorizontal: 16,
            borderRadius: 20,
            borderWidth: 2.5,
            borderColor: c.ink,
            borderStyle: 'dashed',
          }}
        >
          <Tile size={46}>
            <Icon name="plus" />
          </Tile>
          <Col flex>
            <T size={17} w={700}>
              Join with a code
            </T>
            <T size={14} lh={18} w={600} color={c.soft}>
              Ask your teacher for it
            </T>
          </Col>
        </Press>
      </Body>
      <BottomNav active="Learn" />
    </Screen>
  );
}
