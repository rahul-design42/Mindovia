import { View } from 'react-native';

import { AdminShell } from '@/ui/admin';
import { Icon } from '@/ui/icons';
import { Button, Card, Col, later, Press, Row, T, Tag, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

/** Design 57: Question moderation */
export default function AdminModerationScreen() {
  return (
    <AdminShell active="Moderation">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <Col style={{ flexShrink: 1 }}>
          <T size={32} lh={38} w={800} heading>
            Question moderation
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            23 waiting · oldest first
          </T>
        </Col>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
        <Col gap={12} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0 }}>
          <Press
            onPress={() => later('Finance Commission statements')}
            style={{
              paddingVertical: 10,
              paddingHorizontal: 14,
              borderRadius: 16,
              backgroundColor: c.yellow,
              borderWidth: 2.5,
              borderColor: c.ink,
              ...shadow(4),
              gap: 2,
            }}
          >
            <T w={800} lines={1} style={{ maxWidth: '100%' }}>
              Finance Commission statements
            </T>
            <T size={14} lh={18} w={600}>
              Reported: answer key may be wrong · 3 days
            </T>
          </Press>
          <Press
            onPress={() => later('Ordinance power of the President')}
            style={{
              paddingVertical: 10,
              paddingHorizontal: 14,
              borderRadius: 16,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
              gap: 2,
            }}
          >
            <T w={800} lines={1} style={{ maxWidth: '100%' }}>
              Ordinance power of the President
            </T>
            <T size={14} lh={18} w={600} color={c.soft}>
              Reported: Hindi text unclear · 2 days
            </T>
          </Press>
          <Press
            onPress={() => later('Value of a fraction expression')}
            style={{
              paddingVertical: 10,
              paddingHorizontal: 14,
              borderRadius: 16,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
              gap: 2,
            }}
          >
            <T w={800} lines={1} style={{ maxWidth: '100%' }}>
              Value of a fraction expression
            </T>
            <T size={14} lh={18} w={600} color={c.soft}>
              New public question · 2 days
            </T>
          </Press>
          <Press
            onPress={() => later('Monsoon onset over Kerala')}
            style={{
              paddingVertical: 10,
              paddingHorizontal: 14,
              borderRadius: 16,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
              gap: 2,
            }}
          >
            <T w={800} lines={1} style={{ maxWidth: '100%' }}>
              Monsoon onset over Kerala
            </T>
            <T size={14} lh={18} w={600} color={c.soft}>
              Reported: two right answers · yesterday
            </T>
          </Press>
          <Press
            onPress={() => later('Rainwater passage, inference')}
            style={{
              paddingVertical: 10,
              paddingHorizontal: 14,
              borderRadius: 16,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
              gap: 2,
            }}
          >
            <T w={800} lines={1} style={{ maxWidth: '100%' }}>
              Rainwater passage, inference
            </T>
            <T size={14} lh={18} w={600} color={c.soft}>
              New public question · today
            </T>
          </Press>
          <T size={14} lh={18} w={600} color={c.soft}>
            18 more in the queue
          </T>
        </Col>
        <View style={{ flexGrow: 2, flexShrink: 1, flexBasis: 480, minWidth: 0 }}>
          <Card pad={[18, 20]} lift={5} gap={10}>
            <Row gap={8} style={{ flexWrap: 'wrap' }}>
              <Tag title="Polity" bg={c.purple} style={{ alignSelf: 'center' }} />
              <Tag title="Single correct" style={{ alignSelf: 'center' }} />
              <Tag title="From: Polity practice set 4" style={{ alignSelf: 'center' }} />
            </Row>
            <View
              style={{
                flexDirection: 'row',
                gap: 10,
                alignItems: 'flex-start',
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: 14,
                backgroundColor: c.coral,
                borderWidth: 2.5,
                borderColor: c.ink,
              }}
            >
              <Icon name="flag" size={20} stroke={2.5} />
              <T size={15} lh={20} w={600} style={{ flexShrink: 1 }}>
                2 students reported: “Statement 2 is also correct, so the key should be (b).”
              </T>
            </View>
            <T size={17} lh={25} w={700}>
              Consider the following statements about the Finance Commission of India:
            </T>
            <T lh={25}>
              {'1. It is constituted by the President under Article 280.'}
              {'\n'}
              {'2. Its recommendations are binding on the Union Government.'}
              {'\n'}
              {'3. It recommends how net tax proceeds are shared between the Union and the States.'}
              {'\n'}
              {'4. Its Chairman must be a sitting or former Supreme Court judge.'}
            </T>
            <T size={17} lh={25} w={700}>
              Which of the statements given above are correct?
            </T>
            <Row
              gap={12}
              style={{
                minHeight: 57,
                paddingVertical: 4,
                paddingHorizontal: 12,
                borderRadius: 14,
                backgroundColor: c.green,
                borderWidth: 2.5,
                borderColor: c.ink,
              }}
            >
              <Tile size={30} radius={15}>
                <T size={15} lh={18} w={800}>
                  a
                </T>
              </Tile>
              <T w={600} style={{ flex: 1, minWidth: 0 }}>
                1 and 3 only
              </T>
              <Icon name="check" size={20} stroke={3} />
            </Row>
            <Row
              gap={12}
              style={{
                minHeight: 57,
                paddingVertical: 4,
                paddingHorizontal: 12,
                borderRadius: 14,
                backgroundColor: c.white,
                borderWidth: 2.5,
                borderColor: c.ink,
              }}
            >
              <Tile size={30} radius={15}>
                <T size={15} lh={18} w={800}>
                  b
                </T>
              </Tile>
              <T w={600} style={{ flex: 1, minWidth: 0 }}>
                1, 2 and 3 only
              </T>
            </Row>
            <Row
              gap={12}
              style={{
                minHeight: 57,
                paddingVertical: 4,
                paddingHorizontal: 12,
                borderRadius: 14,
                backgroundColor: c.white,
                borderWidth: 2.5,
                borderColor: c.ink,
              }}
            >
              <Tile size={30} radius={15}>
                <T size={15} lh={18} w={800}>
                  c
                </T>
              </Tile>
              <T w={600} style={{ flex: 1, minWidth: 0 }}>
                2 and 4 only
              </T>
            </Row>
            <Row
              gap={12}
              style={{
                minHeight: 57,
                paddingVertical: 4,
                paddingHorizontal: 12,
                borderRadius: 14,
                backgroundColor: c.white,
                borderWidth: 2.5,
                borderColor: c.ink,
              }}
            >
              <Tile size={30} radius={15}>
                <T size={15} lh={18} w={800}>
                  d
                </T>
              </Tile>
              <T w={600} style={{ flex: 1, minWidth: 0 }}>
                1, 3 and 4 only
              </T>
            </Row>
            <Row gap={12} style={{ flexWrap: 'wrap', marginTop: 6 }}>
              <Button
                title="Key is right, keep it"
                iconRight="check"
                bg={c.green}
                height={48}
                size={18}
                lift={4}
                onPress={() => later('Key is right, keep it')}
                style={{ flexGrow: 1, flexShrink: 1, flexBasis: 200 }}
              />
              <Button
                title="Send back to author"
                height={48}
                onPress={() => later('Send back to author')}
                style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160 }}
              />
              <Button title="Remove" icon="trash" bg={c.coral} height={48} onPress={() => later('Remove')} />
            </Row>
          </Card>
        </View>
      </View>
    </AdminShell>
  );
}
