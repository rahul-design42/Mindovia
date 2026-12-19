import { MarkStepper } from '@/ui/inputs';
import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Chips, Col, Field, Footer, Header, later, Link, Press, Row, Screen, T } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

/** Design 30: Evaluate answers */
export default function EvaluateScreen() {
  return (
    <Screen>
      <Header
        title="Evaluate"
        subtitle="7 of 18 · Kavya Raghunathan"
        right={<Link title="Skip" onPress={() => later('Skip')} />}
      />
      <Body gap={12}>
        <Card pad={[10, 14]} lift={4} gap={2}>
          <T size={14} lh={18} w={600} color={c.soft}>
            Question · 10 marks
          </T>
          <T w={700}>Is cooperative federalism working in India? Discuss with examples.</T>
        </Card>
        <Col gap={4}>
          <T size={14} lh={18} w={700}>
            {"Kavya's answer"}
          </T>
          <View
            style={{
              minHeight: 180,
              paddingVertical: 10,
              paddingHorizontal: 14,
              borderRadius: 14,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
            }}
          >
            <T>
              Cooperative federalism works best where the Centre and the States share a forum. The GST Council shows both levels
              pooling tax powers and voting together. Yet the same years saw disputes over cess revenue and the role of Governors,
              which suggests that cooperation depends on trust more than on structure. The Finance Commission…
            </T>
          </View>
        </Col>
        <Row gap={12}>
          <T size={17} w={800} style={{ flex: 1, minWidth: 0 }}>
            Marks
          </T>
          <MarkStepper initial={7} max={10} />
        </Row>
        <Field label="Feedback for Kavya" initial="Strong examples. Add the Inter-State Council." />
        <Chips multi initial={[]} on={c.green} items={['Good structure', 'Add examples']} />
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
