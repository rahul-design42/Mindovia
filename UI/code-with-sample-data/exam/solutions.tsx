import { Icon } from '@/ui/icons';
import {
  Body,
  Button,
  Card,
  Col,
  Footer,
  frac,
  Header,
  IconButton,
  later,
  MathText,
  Option,
  Press,
  root,
  Row,
  Screen,
  T,
  Tag,
} from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

/** Design 27: Solutions review */
export default function SolutionsScreen() {
  return (
    <Screen>
      <Header
        title="Solutions"
        subtitle="Question 51 of 100 · Basic numeracy"
        right={<IconButton icon="bookmark" label="Bookmark this question" onPress={() => later('Bookmark this question')} />}
      />
      <Body gap={12}>
        <Row gap={8}>
          <Tag title="You chose (c)" bg={c.coral} />
          <Tag title="Right answer: (a)" bg={c.green} />
          <Tag title="−0.66" />
        </Row>
        <Card pad={[8, 16]} lift={4} gap={8}>
          <MathText
            size={18}
            lh={46}
            w={600}
            parts={['What is the value of (', frac('3', '4'), ' + ', frac('5', '6'), ') ÷ ', root('49', '36'), ' ?']}
          />
        </Card>
        <Col gap={8}>
          <Option letter="a" tone="right" icon="check" minHeight={54}>
            <MathText size={17} lh={24} w={600} parts={[frac('19', '14')]} />
          </Option>
          <Option letter="b" minHeight={54}>
            <MathText size={17} lh={24} w={600} parts={[frac('133', '72')]} />
          </Option>
          <Option letter="c" tone="wrong" icon="close" minHeight={54}>
            <MathText size={17} lh={24} w={600} parts={[frac('19', '12')]} />
          </Option>
          <Option letter="d" minHeight={54}>
            <MathText size={17} lh={24} w={600} parts={[frac('7', '6')]} />
          </Option>
        </Col>
        <Card bg={c.blue} pad={[12, 16]} lift={4}>
          <T size={17} w={800}>
            Why
          </T>
          <MathText
            size={16}
            lh={44}
            w={500}
            parts={[
              'First add: ',
              frac('3', '4'),
              ' + ',
              frac('5', '6'),
              ' = ',
              frac('19', '12'),
              '. The root of ',
              frac('49', '36'),
              ' is ',
              frac('7', '6'),
              '. Dividing by ',
              frac('7', '6'),
              ' is multiplying by ',
              frac('6', '7'),
              ', which gives ',
              frac('19', '14'),
              '.',
            ]}
          />
        </Card>
      </Body>
      <Footer>
        <Press
          row
          label="Previous question"
          onPress={() => later('Previous question')}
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
        <Button title="Next question" dark arrow flex onPress={() => later('Next question')} />
      </Footer>
    </Screen>
  );
}
