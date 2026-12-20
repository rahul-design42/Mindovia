import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Footer, go, Header, IconButton, later, Option, Press, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

/** Design 20: Review imported questions */
export default function ReviewImportScreen() {
  return (
    <Screen>
      <Header
        title="Review import"
        subtitle="Question 14 of 100 · 9 need a look"
        right={
          <IconButton
            icon="filter"
            label="Show only questions that need a look"
            onPress={() => later('Show only questions that need a look')}
            bg={c.yellow}
          />
        }
      />
      <Body>
        <Tabs items={['Extracted', 'Original page']} />
        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            alignItems: 'flex-start',
            paddingVertical: 10,
            paddingHorizontal: 12,
            borderRadius: 14,
            backgroundColor: c.coral,
            borderWidth: 2.5,
            borderColor: c.ink,
          }}
        >
          <Icon name="alert" size={20} stroke={2.5} />
          <T size={15} lh={20} w={600} style={{ flexShrink: 1 }}>
            Check option (c). The scan is unclear there.
          </T>
        </View>
        <Card lift={5} gap={10}>
          <Row gap={8}>
            <Tag title="Q14" bg={c.yellow} />
            <Tag title="हिंदी" bg={c.blue} />
            <Tag title="Single correct" />
          </Row>
          <T size={18} lh={28} w={600}>
            निम्नलिखित में से कौन-सा अनुच्छेद भारत के राष्ट्रपति को अध्यादेश जारी करने की शक्ति प्रदान करता है?
          </T>
          <Option letter="a" minHeight={50}>
            अनुच्छेद 72
          </Option>
          <Option letter="b" minHeight={50}>
            अनुच्छेद 123
          </Option>
          <Option letter="c" tone="wrong" icon="alert" minHeight={50}>
            अनुच्छेद 2l3
          </Option>
          <Row gap={10} style={{ marginTop: -2, marginLeft: 12 }}>
            <T size={14} lh={18} w={600} color={c.soft}>
              On the page:
            </T>
            <View
              style={{
                paddingVertical: 2,
                paddingHorizontal: 12,
                backgroundColor: '#F1F1EC',
                borderWidth: 1.5,
                borderColor: '#9A9A92',
              }}
            >
              <T size={17} lh={26} style={{ fontFamily: 'serif', letterSpacing: 0.34 }}>
                (c) अनुच्छेद 213
              </T>
            </View>
          </Row>
          <Option letter="d" minHeight={50}>
            अनुच्छेद 356
          </Option>
          <Row gap={8}>
            <T size={14} lh={18} w={600} color={c.soft} style={{ flexShrink: 1 }}>
              Answer key from the paper:
            </T>
            <Tag title="(b)" bg={c.green} />
          </Row>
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
        <Press
          row
          label="Edit this question"
          onPress={() => go('editQuestion')}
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
          <Icon name="pencil" stroke={2.5} />
        </Press>
        <Button title="Looks right" dark iconRight="check" flex onPress={() => go('editExam')} />
      </Footer>
    </Screen>
  );
}
