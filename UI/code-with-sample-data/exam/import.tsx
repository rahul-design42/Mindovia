import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { back, Body, Button, Card, Col, Footer, Header, Progress, Row, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 19: Import a paper */
export default function ImportPaperScreen() {
  return (
    <Screen>
      <Header title="Import a paper" />
      <Body gap={18}>
        <Card lift={4} gap={8}>
          <Row gap={12}>
            <Tile size={46} bg={c.coral}>
              <Icon name="file" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                UPSC_Prelims_2024_GS1.pdf
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                24 pages · 3.1 MB
              </T>
            </Col>
          </Row>
        </Card>
        <Card pad={[18, 16]} lift={5} gap={16}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <Tile size={30} bg={c.green} radius={15}>
              <Icon name="check" size={16} stroke={3.5} />
            </Tile>
            <Col gap={4} flex>
              <T size={17} w={700}>
                Uploaded
              </T>
              <T size={14} lh={18} w={600} color={c.soft}>
                Your file is safe with us
              </T>
            </Col>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <Tile size={30} bg={c.yellow} radius={15}>
              <T size={15} lh={18} w={800}>
                2
              </T>
            </Tile>
            <Col gap={4} flex>
              <T size={17} w={700}>
                Reading pages
              </T>
              <T size={14} lh={18} w={600} color={c.soft}>
                Page 14 of 24 · about a minute left
              </T>
              <Progress value={58} color={c.pink} label="Page 14 of 24" height={14} />
            </Col>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <Tile size={30} radius={15} />
            <Col gap={4} flex>
              <T size={17} w={600} color={c.soft}>
                Finding questions and options
              </T>
            </Col>
          </View>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <Tile size={30} radius={15} />
            <Col gap={4} flex>
              <T size={17} w={600} color={c.soft}>
                Ready for you to review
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
            backgroundColor: c.blue,
            borderWidth: 2.5,
            borderColor: c.ink,
          }}
        >
          <Icon name="info" size={20} stroke={2.5} />
          <T size={15} lh={20} w={600} style={{ flexShrink: 1 }}>
            You can leave this screen. We keep going and tell you when it is ready.
          </T>
        </View>
        <T size={14} lh={18} w={600} color={c.soft}>
          If something fails, nothing is lost. Tap Try again and we carry on from the last page read.
        </T>
      </Body>
      <Footer>
        <Button title="Cancel import" height={48} flex onPress={back} />
      </Footer>
    </Screen>
  );
}
