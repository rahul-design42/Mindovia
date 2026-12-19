import { MarkStepper } from '@/ui/inputs';
import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Chips, Col, Field, Footer, Header, later, Link, Press, Row, Screen, T, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

/** Design 41: Check homework */
export default function CheckHomeworkScreen() {
  return (
    <Screen>
      <Header
        title="Check homework"
        subtitle="12 of 42 · Mohammed Irfanuddin Siddiqui"
        right={<Link title="Skip" onPress={() => later('Skip')} />}
      />
      <Body>
        <Card lift={4} gap={10}>
          <Row gap={12}>
            <Tile size={46} bg={c.coral}>
              <Icon name="file" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                federalism-essay.pdf
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                Page 1 of 2 · on time
              </T>
            </Col>
            <Link title="Open" onPress={() => later('Open')} />
          </Row>
          <View
            style={{
              height: 200,
              overflow: 'hidden',
              paddingVertical: 14,
              paddingHorizontal: 16,
              backgroundColor: '#FFFEF8',
              borderWidth: 2,
              borderColor: c.ink,
              borderRadius: 8,
            }}
          >
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <View
                key={n}
                style={{ position: 'absolute', left: 0, right: 0, top: n * 25, height: 1, backgroundColor: '#D9E5F4' }}
              />
            ))}
            <T size={15} lh={25} color="#2A2F45" style={{ fontFamily: 'serif', fontStyle: 'italic' }}>
              Cooperative federalism in India is best seen in the GST Council, where the Union and the States sit together and
              decide by vote. However the pandemic years showed its limits, as States asked for compensation cess to continue and
              the Centre…
            </T>
          </View>
        </Card>
        <Row gap={12}>
          <T size={17} w={800} style={{ flex: 1, minWidth: 0 }}>
            Marks
          </T>
          <MarkStepper initial={8} max={10} />
        </Row>
        <Field label="Feedback" initial="Clear argument. Check the cess dates." />
        <Chips multi on={c.green} items={['Well argued', 'Needs sources']} />
      </Body>
      <Footer>
        <Press
          row
          label="Previous student"
          onPress={() => later('Previous student')}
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
        <Button title="Save and next" dark arrow flex onPress={() => later('Save and next')} />
      </Footer>
    </Screen>
  );
}
