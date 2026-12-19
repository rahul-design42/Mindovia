import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Footer, go, later, OptionList, Press, Row, Run, Screen, T } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

/** Design 25: Exam attempt */
export default function AttemptScreen() {
  return (
    <Screen>
      <Row gap={12} style={{ justifyContent: 'space-between', paddingTop: 14, paddingRight: 24, paddingLeft: 20 }}>
        <Col style={{ flexShrink: 1, minWidth: 0 }}>
          <T size={14} lh={18} w={600} color={c.soft} lines={1}>
            Mock 7 · Polity and governance
          </T>
          <T size={22} lh={28} w={800} heading>
            {'Question 24 '}
            <Run w={600} color={c.soft}>
              of 100
            </Run>
          </T>
        </Col>
        <Col gap={2} style={{ alignItems: 'flex-end' }}>
          <Row
            gap={6}
            accessible
            accessibilityLabel="Time left"
            style={{
              height: 41,
              paddingHorizontal: 12,
              borderRadius: 18,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
            }}
          >
            <Icon name="clock" size={18} stroke={2.5} />
            <T size={18} w={800} style={{ fontVariant: ['tabular-nums'] }}>
              1:12:46
            </T>
          </Row>
          <Row gap={4}>
            <Icon name="check" size={13} stroke={3.5} />
            <T size={12} lh={16} w={700} color={c.soft}>
              Saved
            </T>
          </Row>
        </Col>
      </Row>
      <Body top={12} gap={12}>
        <Card lift={4} gap={6}>
          <T size={17} lh={25} w={600}>
            Consider the following statements about the Finance Commission of India:
          </T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <T lh={24} w={800}>
              1.
            </T>
            <T lh={24} style={{ flexShrink: 1 }}>
              It is constituted by the President under Article 280.
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <T lh={24} w={800}>
              2.
            </T>
            <T lh={24} style={{ flexShrink: 1 }}>
              Its recommendations are binding on the Union Government.
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <T lh={24} w={800}>
              3.
            </T>
            <T lh={24} style={{ flexShrink: 1 }}>
              It recommends how net tax proceeds are shared between the Union and the States.
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <T lh={24} w={800}>
              4.
            </T>
            <T lh={24} style={{ flexShrink: 1 }}>
              Its Chairman must be a sitting or former Supreme Court judge.
            </T>
          </View>
          <T size={17} lh={25} w={600}>
            Which of the statements given above are correct?
          </T>
        </Card>
        <OptionList options={['1 and 3 only', '1, 2 and 3 only', '2 and 4 only', '1, 3 and 4 only']} initial={0} />
      </Body>
      <Footer gap={10}>
        <Button title="24/100" icon="grid" onPress={() => go('palette')} />
        <Press
          row
          label="Mark for review"
          onPress={() => later('Mark for review')}
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            backgroundColor: c.white,
            borderWidth: 2.5,
            borderColor: c.ink,
            ...shadow(3),
            justifyContent: 'center',
          }}
        >
          <Icon name="flag" stroke={2.5} />
        </Press>
        <Press
          row
          label="Previous question"
          onPress={() => later('Previous question')}
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            backgroundColor: c.white,
            borderWidth: 2.5,
            borderColor: c.ink,
            ...shadow(3),
            justifyContent: 'center',
          }}
        >
          <Icon name="back" stroke={2.5} />
        </Press>
        <Button title="Next" dark arrow flex onPress={() => later('Next')} />
      </Footer>
    </Screen>
  );
}
