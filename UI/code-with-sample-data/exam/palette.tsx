import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { back, Body, Button, Card, Col, Footer, IconButton, Press, replace, Row, Screen, T, Tabs, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

const CURRENT = 24;
const MARKED = [9, 18];

function Cell({ n }: { n: number }) {
  const state = n < CURRENT ? 'answered' : n === CURRENT ? 'current' : 'not seen';
  const marked = MARKED.includes(n);
  const look = {
    answered: { backgroundColor: c.ink, borderColor: c.ink },
    current: { backgroundColor: c.yellow, borderColor: c.ink, ...shadow(3) },
    'not seen': { borderColor: '#8A8370', borderStyle: 'dashed' as const },
  }[state];
  return (
    <Press
      label={`Question ${n}, ${state}${marked ? ', marked for review' : ''}`}
      onPress={back}
      style={[{ flex: 1, height: 52, borderRadius: 14, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' }, look]}
    >
      <T size={18} w={800} color={{ answered: c.white, current: c.ink, 'not seen': c.soft }[state]}>
        {n}
      </T>
      {marked ? (
        <View
          style={{
            position: 'absolute',
            top: -10.5,
            right: -10.5,
            width: 22,
            height: 22,
            borderRadius: 11,
            borderWidth: 2,
            borderColor: c.ink,
            backgroundColor: c.pink,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="flag" size={12} stroke={3} />
        </View>
      ) : null}
    </Press>
  );
}

/** Design 25b: Question palette */
export default function PaletteScreen() {
  return (
    <Screen>
      <Row gap={12} style={{ paddingTop: 16, paddingRight: 24, paddingLeft: 20 }}>
        <Col flex>
          <T size={24} lh={30} w={800} lines={1} heading>
            All questions
          </T>
        </Col>
        <IconButton icon="close" label="Close palette" onPress={back} />
      </Row>
      <Body gap={16}>
        <Card pad={12} lift={4} gap={8}>
          <Col gap={10}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Row gap={8} flex>
                <Tile size={26} bg={c.ink} radius={8} />
                <Col style={{ minWidth: 0 }}>
                  <T size={17} lh={20} w={800}>
                    23
                  </T>
                  <T size={12} lh={14} w={700} color={c.soft}>
                    Answered
                  </T>
                </Col>
              </Row>
              <Row gap={8} flex>
                <Tile size={26} radius={8} />
                <Col style={{ minWidth: 0 }}>
                  <T size={17} lh={20} w={800}>
                    1
                  </T>
                  <T size={12} lh={14} w={700} color={c.soft}>
                    Skipped
                  </T>
                </Col>
              </Row>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Row gap={8} flex>
                <Row
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 8,
                    justifyContent: 'center',
                    borderWidth: 2,
                    borderColor: '#8A8370',
                    borderStyle: 'dashed',
                  }}
                />
                <Col style={{ minWidth: 0 }}>
                  <T size={17} lh={20} w={800}>
                    76
                  </T>
                  <T size={12} lh={14} w={700} color={c.soft}>
                    Not seen
                  </T>
                </Col>
              </Row>
              <Row gap={8} flex>
                <Tile size={26} bg={c.pink} radius={8}>
                  <Icon name="flag" size={12} stroke={3} />
                </Tile>
                <Col style={{ minWidth: 0 }}>
                  <T size={17} lh={20} w={800}>
                    2
                  </T>
                  <T size={12} lh={14} w={700} color={c.soft}>
                    Marked
                  </T>
                </Col>
              </Row>
            </View>
          </Col>
        </Card>
        <Tabs items={['Polity', 'Reading', 'Numeracy', 'हिंदी']} />
        <Col gap={12}>
          {[0, 1, 2, 3, 4].map((r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 12 }}>
              {[1, 2, 3, 4, 5].map((k) => (
                <Cell key={k} n={r * 5 + k} />
              ))}
            </View>
          ))}
        </Col>
        <T size={14} lh={18} w={600} color={c.soft}>
          Questions 1 to 25 · tap a number to jump there
        </T>
      </Body>
      <Footer column gap={8}>
        <Button title="Submit exam" dark iconRight="check" onPress={() => replace('result')} />
        <T size={14} lh={18} w={600} color={c.soft} center>
          77 questions are still unanswered
        </T>
      </Footer>
    </Screen>
  );
}
