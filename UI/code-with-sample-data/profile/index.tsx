import { View } from 'react-native';

import {
  Body,
  BottomNav,
  Button,
  Card,
  Col,
  go,
  IconButton,
  later,
  Link,
  Press,
  Row,
  Run,
  Screen,
  T,
  Tag,
  Tile,
  TopBar,
} from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 51: My profile */
export default function ProfileScreen() {
  return (
    <Screen>
      <TopBar
        eyebrow="Student"
        title="Profile"
        right={<IconButton icon="gear" label="Account settings" onPress={() => go('account')} />}
      />
      <Body gap={16}>
        <Card bg={c.yellow} pad={16} lift={5} gap={12}>
          <Row gap={14}>
            <Tile size={68} bg={c.blue} radius={34}>
              <T size={24} lh={27} w={800}>
                AK
              </T>
            </Tile>
            <Col gap={2} flex>
              <T size={21} lh={26} w={800}>
                Ananya Krishnamurthy
              </T>
              <T size={14} lh={18} w={600}>
                @ananya.k · Prayagraj
              </T>
            </Col>
          </Row>
          <Row gap={8}>
            <Tag title="Goal: UPSC CSE 2027" />
            <Tag title="English · हिंदी" />
          </Row>
        </Card>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Exams
            </T>
            <T size={30} lh={36} w={800}>
              12
            </T>
          </Card>
          <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Attempts
            </T>
            <T size={30} lh={36} w={800}>
              48
            </T>
          </Card>
          <Card bg={c.purple} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Accuracy
            </T>
            <T size={30} lh={36} w={800}>
              {'76'}
              <Run size={18} w={700}>
                {' %'}
              </Run>
            </T>
          </Card>
        </View>
        <Card lift={5} gap={10}>
          <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
            <T size={19} lh={24} w={800} heading>
              Institutions
            </T>
            <Link title="Join another" onPress={() => go('joinCode')} />
          </Row>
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
                Student · 3 classes
              </T>
            </Col>
          </Press>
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
          </Press>
        </Card>
        <Button title="Edit profile" icon="pencil" height={48} onPress={() => later('Edit profile')} />
      </Body>
      <BottomNav active="Profile" />
    </Screen>
  );
}
