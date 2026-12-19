import { useState } from 'react';
import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import {
  back,
  Body,
  Button,
  Col,
  Field,
  Footer,
  Header,
  IconButton,
  Input,
  later,
  Press,
  Row,
  Screen,
  T,
  Tabs,
  Tile,
} from '@/ui/kit';
import { c } from '@/ui/theme';

const OPTIONS = ['1 and 3 only', '1, 2 and 3 only', '2 and 4 only', '1, 3 and 4 only'];

/** Design 22: Question editor */
export default function EditQuestionScreen() {
  const [right, setRight] = useState(0);
  return (
    <Screen>
      <Header
        title="Question 24"
        subtitle="Polity and governance"
        right={<IconButton icon="trash" label="Delete question" onPress={() => later('Delete question')} />}
      />
      <Body>
        <Tabs items={['Single correct', 'Multiple', 'Descriptive']} />
        <Field
          label="Question"
          multiline
          initial="Consider the following statements about the Finance Commission of India: 1. It is constituted by the President under Article 280…"
          boxStyle={{ height: undefined, minHeight: 112, alignItems: 'flex-start', paddingVertical: 10 }}
        />
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          <Press
            row
            gap={6}
            onPress={() => later('Bold')}
            style={{
              height: 38,
              paddingHorizontal: 12,
              borderRadius: 10,
              backgroundColor: c.white,
              borderWidth: 2,
              borderColor: c.ink,
            }}
          >
            <T size={14} w={800}>
              Bold
            </T>
          </Press>
          <Press
            row
            gap={6}
            onPress={() => later('Maths')}
            style={{
              height: 38,
              paddingHorizontal: 12,
              borderRadius: 10,
              backgroundColor: c.white,
              borderWidth: 2,
              borderColor: c.ink,
            }}
          >
            <Icon name="plus" size={18} stroke={2.5} />
            <T size={14} w={800}>
              Maths
            </T>
          </Press>
          <Press
            row
            gap={6}
            onPress={() => later('Image')}
            style={{
              height: 38,
              paddingHorizontal: 12,
              borderRadius: 10,
              backgroundColor: c.white,
              borderWidth: 2,
              borderColor: c.ink,
            }}
          >
            <Icon name="image" size={18} stroke={2.5} />
            <T size={14} w={800}>
              Image
            </T>
          </Press>
          <Press
            row
            gap={6}
            onPress={() => later('हिंदी')}
            style={{
              height: 38,
              paddingHorizontal: 12,
              borderRadius: 10,
              backgroundColor: c.white,
              borderWidth: 2,
              borderColor: c.ink,
            }}
          >
            <T size={14} w={800}>
              हिंदी
            </T>
          </Press>
        </Row>
        <Col gap={8}>
          <T size={14} lh={18} w={700}>
            Options · tap the circle for the right answer
          </T>
          {OPTIONS.map((text, i) => {
            const letter = 'abcd'[i];
            return (
              <Row key={letter} gap={10}>
                <Press
                  label={`Mark ${letter} as correct`}
                  accessibilityState={{ selected: i === right }}
                  onPress={() => setRight(i)}
                >
                  <Tile size={32} radius={16} bg={i === right ? c.green : c.white}>
                    {i === right ? <Icon name="check" size={16} stroke={3.5} /> : null}
                  </Tile>
                </Press>
                <Row
                  gap={8}
                  flex
                  style={{
                    height: 46,
                    paddingHorizontal: 12,
                    borderRadius: 14,
                    backgroundColor: c.white,
                    borderWidth: 2.5,
                    borderColor: c.ink,
                  }}
                >
                  <T size={15} lh={20} w={800} color={c.soft}>
                    {letter}
                  </T>
                  <Input label={`Option ${letter}`} initial={text} />
                </Row>
              </Row>
            );
          })}
        </Col>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Field label="Marks if right" initial="2" style={{ flex: 1, minWidth: 0 }} />
          <Field label="Taken off if wrong" initial="0.66" style={{ flex: 1, minWidth: 0 }} />
        </View>
      </Body>
      <Footer>
        <Button title="Save question" dark iconRight="check" flex onPress={back} />
      </Footer>
    </Screen>
  );
}
