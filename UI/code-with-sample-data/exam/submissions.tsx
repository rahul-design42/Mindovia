import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Footer, go, Header, Press, Run, Screen, SpaceBar, T, Tabs, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 29: Exam submissions */
export default function SubmissionsScreen() {
  return (
    <Screen>
      <Header title="Submissions" subtitle="Federalism essay · Polity batch B" />
      <SpaceBar name="Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj" />
      <Body>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Submitted
            </T>
            <T size={30} lh={36} w={800}>
              {'42'}
              <Run size={18} w={700}>
                {' / 48'}
              </Run>
            </T>
            <T size={14} lh={18} w={600}>
              6 not yet
            </T>
          </Card>
          <Card bg={c.coral} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              To evaluate
            </T>
            <T size={30} lh={36} w={800}>
              18
            </T>
            <T size={14} lh={18} w={600}>
              24 done
            </T>
          </Card>
        </View>
        <Tabs items={['To evaluate 18', 'Done 24', 'Missing 6']} />
        <Press row gap={12} onPress={() => go('evaluate')}>
          <Tile size={44} bg={c.blue} radius={22}>
            <T size={15} lh={17} w={800}>
              AK
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Ananya Krishnamurthy
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Submitted Tue, 8:12 pm
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press row gap={12} onPress={() => go('evaluate')}>
          <Tile size={44} bg={c.green} radius={22}>
            <T size={15} lh={17} w={800}>
              MS
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Mohammed Irfanuddin Siddiqui
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Submitted Tue, 9:40 pm
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press row gap={12} onPress={() => go('evaluate')}>
          <Tile size={44} bg={c.coral} radius={22}>
            <T size={15} lh={17} w={800}>
              KR
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Kavya Raghunathan
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Submitted Wed, 9:20 am
            </T>
          </Col>
          <Tag title="Late" bg={c.yellow} style={{ alignSelf: 'center' }} />
        </Press>
        <Press row gap={12} onPress={() => go('evaluate')}>
          <Tile size={44} bg={c.purple} radius={22}>
            <T size={15} lh={17} w={800}>
              TB
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Thiruvengadam Balasubramanian Iyengar
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Submitted Wed, 7:05 am
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press row gap={12} onPress={() => go('evaluate')}>
          <Tile size={44} bg={c.yellow} radius={22}>
            <T size={15} lh={17} w={800}>
              PD
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Priya Deshpande
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Submitted Mon, 6:31 pm
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
      </Body>
      <Footer>
        <Button title="Evaluate all 18" dark arrow flex onPress={() => go('evaluate')} />
      </Footer>
    </Screen>
  );
}
