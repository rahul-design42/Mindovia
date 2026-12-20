import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Chips, Col, Field, go, Header, later, Press, Screen, SpaceBar, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 36: Library */
export default function LibraryScreen() {
  return (
    <Screen>
      <Header title="Library" />
      <SpaceBar name="Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj" />
      <Body>
        <Field icon="search" placeholder="Search notes and lectures" />
        <Chips items={['All', 'Notes', 'Lectures', 'Polity']} />
        <Press row gap={12} onPress={() => later('Centre–State relations')}>
          <Tile size={46} bg={c.coral}>
            <Icon name="file" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Centre–State relations
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              PDF · 14 pages · Dr. Iyer · yesterday
            </T>
          </Col>
          <View accessible accessibilityLabel="Download" style={{ flexDirection: 'row' }}>
            <Icon name="download" size={20} stroke={2.5} />
          </View>
        </Press>
        <Press row gap={12} onPress={() => go('lecture')}>
          <Tile size={46} bg={c.blue}>
            <Icon name="play" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Lecture 12: Emergency provisions
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Video · 48 min · Dr. Iyer · Mon
            </T>
          </Col>
          <View accessible accessibilityLabel="Download" style={{ flexDirection: 'row' }}>
            <Icon name="download" size={20} stroke={2.5} />
          </View>
        </Press>
        <Press row gap={12} onPress={() => later('Himalayan drainage systems')}>
          <Tile size={46} bg={c.coral}>
            <Icon name="file" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Himalayan drainage systems
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              PDF · 9 pages · S. Parthasarathy
            </T>
          </Col>
          <View accessible accessibilityLabel="Download" style={{ flexDirection: 'row' }}>
            <Icon name="download" size={20} stroke={2.5} />
          </View>
        </Press>
        <Press row gap={12} onPress={() => go('lecture')}>
          <Tile size={46} bg={c.blue}>
            <Icon name="play" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Lecture 7: How the monsoon works
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Video · 52 min · S. Parthasarathy
            </T>
          </Col>
          <View accessible accessibilityLabel="Download" style={{ flexDirection: 'row' }}>
            <Icon name="download" size={20} stroke={2.5} />
          </View>
        </Press>
        <Press row gap={12} onPress={() => later('भारतीय संविधान: प्रस्तावना')}>
          <Tile size={46} bg={c.coral}>
            <Icon name="file" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              भारतीय संविधान: प्रस्तावना
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              PDF · 6 pages · Dr. Iyer
            </T>
          </Col>
          <View accessible accessibilityLabel="Download" style={{ flexDirection: 'row' }}>
            <Icon name="download" size={20} stroke={2.5} />
          </View>
        </Press>
        <Press row gap={12} onPress={() => later('Budget terms cheat sheet')}>
          <Tile size={46} bg={c.coral}>
            <Icon name="file" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Budget terms cheat sheet
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              PDF · 2 pages · Meenakshi Sundaram
            </T>
          </Col>
          <View accessible accessibilityLabel="Download" style={{ flexDirection: 'row' }}>
            <Icon name="download" size={20} stroke={2.5} />
          </View>
        </Press>
      </Body>
    </Screen>
  );
}
