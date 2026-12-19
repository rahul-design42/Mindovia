import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, go, Header, IconButton, later, Press, Row, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 37: Lecture viewer */
export default function LectureScreen() {
  return (
    <Screen>
      <Header
        title="Lecture 12"
        right={<IconButton icon="download" label="Save for offline" onPress={() => later('Save for offline')} />}
      />
      <Col
        style={{
          marginTop: 14,
          height: 225,
          backgroundColor: c.ink,
          borderTopWidth: 2.5,
          borderColor: c.ink,
          borderBottomWidth: 2.5,
          justifyContent: 'flex-end',
        }}
      >
        <Press
          row
          label="Play"
          onPress={() => later('Play')}
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            marginTop: -36,
            marginLeft: -36,
            width: 72,
            height: 72,
            borderRadius: 36,
            backgroundColor: c.yellow,
            borderWidth: 2.5,
            borderColor: c.ink,
            justifyContent: 'center',
          }}
        >
          <Icon name="play" size={30} stroke={2.5} filled />
        </Press>
        <Row gap={10} style={{ paddingRight: 16, paddingBottom: 12, paddingLeft: 16 }}>
          <T size={13} lh={16} w={700} color={c.white}>
            12:40
          </T>
          <View
            accessible
            accessibilityLabel="12 minutes 40 of 48 minutes 15"
            style={{ flex: 1, minWidth: 0, height: 8, borderRadius: 4, backgroundColor: '#55524A' }}
          >
            <View style={{ width: '26%', height: 8, borderRadius: 4, backgroundColor: c.yellow }} />
          </View>
          <T size={13} lh={16} w={700} color={c.white}>
            48:15
          </T>
        </Row>
      </Col>
      <Body>
        <Col gap={2}>
          <T size={24} lh={30} w={800}>
            Emergency provisions
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            Dr. Raghavendra Subramanian Iyer · Polity batch B · Mon 14 Dec
          </T>
        </Col>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          <Button title="1× speed" height={40} onPress={() => later('1× speed')} />
          <Button title="Captions" height={40} onPress={() => later('Captions')} />
          <Button title="Full screen" height={40} onPress={() => later('Full screen')} />
        </Row>
        <T size={15} lh={21} w={600} color={c.soft}>
          Articles 352 to 360: national emergency, President’s Rule and financial emergency, and what each does to the federal
          balance.
        </T>
        <Card lift={5} gap={10}>
          <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
            <T size={19} lh={24} w={800} heading style={{ flexShrink: 1 }}>
              With this lecture
            </T>
          </Row>
          <Press row gap={12} onPress={() => later('Slides: Articles 352 to 360')}>
            <Tile size={46} bg={c.coral}>
              <Icon name="file" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Slides: Articles 352 to 360
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                PDF · 22 pages
              </T>
            </Col>
          </Press>
          <Press row gap={12} onPress={() => go('instructions')}>
            <Tile size={46} bg={c.yellow}>
              <Icon name="pencil" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                Quiz: Emergency provisions
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                10 questions · 10 min
              </T>
            </Col>
          </Press>
        </Card>
      </Body>
    </Screen>
  );
}
