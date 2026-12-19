import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Footer, Header, replace, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 33: Institution and join status */
export default function InstitutionStatusScreen() {
  return (
    <Screen>
      <Header title="Institution" />
      <Body gap={16}>
        <Card pad={16} lift={5} gap={12}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
            <Tile size={64} bg={c.purple} radius={32}>
              <T size={23} lh={25} w={800}>
                SI
              </T>
            </Tile>
            <Col gap={2} flex>
              <T size={19} lh={24} w={800}>
                Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj
              </T>
              <T size={14} lh={18} w={600} color={c.soft}>
                Coaching centre · Prayagraj
              </T>
            </Col>
          </View>
          <Tag title="REQUEST SENT · WAITING FOR AN ADMIN" bg={c.yellow} rotate={-2} spaced />
          <T size={14} lh={18} w={600} color={c.soft}>
            Sent today, 4:10 pm. We will tell you when an admin answers.
          </T>
        </Card>
        <Card lift={4} gap={8}>
          <T size={17} w={800}>
            About
          </T>
          <T size={15} lh={21}>
            Classroom and online batches for UPSC and state services, with weekly mocks and answer-writing practice.
          </T>
        </Card>
        <Row gap={12}>
          <Tile size={46} bg={c.blue}>
            <Icon name="people" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              12 teachers
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Polity, History, Geography, CSAT
            </T>
          </Col>
        </Row>
        <Row gap={12}>
          <Tile size={46} bg={c.green}>
            <Icon name="book" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              9 classes
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              You choose one after you are approved
            </T>
          </Col>
        </Row>
        <Row gap={12}>
          <Tile size={46} bg={c.coral}>
            <Icon name="file" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Notes, homework and exams
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Open to members only
            </T>
          </Col>
        </Row>
      </Body>
      <Footer>
        <Button title="Cancel my request" flex onPress={() => replace('learn')} />
      </Footer>
    </Screen>
  );
}
