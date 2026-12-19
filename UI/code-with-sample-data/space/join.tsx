import { CodeInput } from '@/ui/inputs';
import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Footer, go, Header, Row, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 31: Join with a code */
export default function JoinCodeScreen() {
  return (
    <Screen>
      <Header title="Join with a code" />
      <Body top={24} gap={18}>
        <T size={28} lh={34} w={800}>
          Type the code your teacher gave you
        </T>
        <CodeInput label="Join code" initial="SANK42" />
        <Row gap={6}>
          <Icon name="check" size={18} stroke={3} />
          <T size={14} lh={18} w={600}>
            Code found
          </T>
        </Row>
        <Card bg={c.green} pad={16} lift={5} gap={8}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
            <Tile size={56} bg={c.purple} radius={28}>
              <T size={20} w={800}>
                SI
              </T>
            </Tile>
            <Col gap={2} flex>
              <T size={18} lh={24} w={800}>
                Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj
              </T>
              <T size={14} lh={18} w={600}>
                Coaching centre · 248 members
              </T>
            </Col>
          </View>
        </Card>
        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            alignItems: 'flex-start',
            paddingVertical: 10,
            paddingHorizontal: 12,
            borderRadius: 14,
            backgroundColor: c.white,
            borderWidth: 2.5,
            borderColor: c.ink,
          }}
        >
          <Icon name="info" size={20} stroke={2.5} />
          <T size={15} lh={20} w={600} style={{ flexShrink: 1 }}>
            An admin approves each student here. You get in as soon as they say yes.
          </T>
        </View>
      </Body>
      <Footer>
        <Button title="Send join request" dark arrow flex onPress={() => go('institutionStatus')} />
      </Footer>
    </Screen>
  );
}
