import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { back, Body, Button, Col, go, IconButton, Input, later, Press, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

/** Design 46: Conversation */
export default function ConversationScreen() {
  return (
    <Screen>
      <Row
        gap={10}
        style={{
          paddingTop: 14,
          paddingRight: 24,
          paddingBottom: 12,
          paddingLeft: 20,
          backgroundColor: c.white,
          borderBottomWidth: 2.5,
          borderColor: c.ink,
        }}
      >
        <IconButton icon="back" label="Back" onPress={back} />
        <Tile size={44} bg={c.purple} radius={22}>
          <T size={15} lh={17} w={800}>
            RI
          </T>
        </Tile>
        <Col flex>
          <T size={17} w={800} lines={1}>
            Dr. Raghavendra Subramanian Iyer
          </T>
          <T size={14} lh={18} w={600} color={c.soft} lines={1}>
            Teacher · Sankalp Institute
          </T>
        </Col>
        <Press
          row
          label="More options"
          onPress={() => go('groupInfo')}
          style={{ width: 36, height: 44, justifyContent: 'center' }}
        >
          <Icon name="more" stroke={4} />
        </Press>
      </Row>
      <Body top={12} gap={10} left={16} right={20}>
        <Tag title="Today" style={{ alignSelf: 'center' }} />
        <Col gap={3} style={{ alignSelf: 'flex-start', maxWidth: '82%' }}>
          <Col
            gap={8}
            style={{
              paddingVertical: 9,
              paddingHorizontal: 13,
              borderTopLeftRadius: 18,
              borderTopRightRadius: 18,
              borderBottomRightRadius: 18,
              borderBottomLeftRadius: 4,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
            }}
          >
            <T lh={23}>Ananya, your essay had strong examples. One gap: the Inter-State Council.</T>
          </Col>
          <Row gap={4} style={{ justifyContent: 'flex-end' }}>
            <T size={12} lh={16} w={700} color={c.soft}>
              6:30 pm
            </T>
          </Row>
        </Col>
        <Col gap={3} style={{ alignSelf: 'flex-end', maxWidth: '82%' }}>
          <Col
            gap={8}
            style={{
              paddingVertical: 9,
              paddingHorizontal: 13,
              borderTopLeftRadius: 18,
              borderTopRightRadius: 18,
              borderBottomRightRadius: 4,
              borderBottomLeftRadius: 18,
              backgroundColor: c.yellow,
              borderWidth: 2.5,
              borderColor: c.ink,
            }}
          >
            <T lh={23}>Thank you sir! मैं आज रात इसे दोबारा लिखूँगी।</T>
          </Col>
          <Row gap={4} style={{ justifyContent: 'flex-end' }}>
            <T size={12} lh={16} w={700} color={c.soft}>
              6:34 pm · Read
            </T>
          </Row>
        </Col>
        <Col gap={3} style={{ alignSelf: 'flex-start', maxWidth: '82%' }}>
          <Col
            gap={8}
            style={{
              paddingVertical: 9,
              paddingHorizontal: 13,
              borderTopLeftRadius: 18,
              borderTopRightRadius: 18,
              borderBottomRightRadius: 18,
              borderBottomLeftRadius: 4,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
            }}
          >
            <T lh={23}>Try this set before Saturday.</T>
            <Row gap={10} style={{ padding: 8, borderRadius: 12, backgroundColor: c.cream, borderWidth: 2, borderColor: c.ink }}>
              <Tile size={40} bg={c.yellow}>
                <Icon name="file" />
              </Tile>
              <Col flex>
                <T size={15} lh={20} w={800} lines={1}>
                  Polity practice set 4
                </T>
                <T size={13} lh={16} w={600} color={c.soft}>
                  Exam · 25 questions · 30 min
                </T>
              </Col>
            </Row>
            <Button title="Open exam" height={38} onPress={() => go('instructions')} />
          </Col>
          <Row gap={4} style={{ justifyContent: 'flex-end' }}>
            <T size={12} lh={16} w={700} color={c.soft}>
              6:40 pm
            </T>
          </Row>
        </Col>
        <Col gap={3} style={{ alignSelf: 'flex-end', maxWidth: '82%' }}>
          <Col
            gap={8}
            style={{
              paddingVertical: 9,
              paddingHorizontal: 13,
              borderTopLeftRadius: 18,
              borderTopRightRadius: 18,
              borderBottomRightRadius: 4,
              borderBottomLeftRadius: 18,
              backgroundColor: c.yellow,
              borderWidth: 2.5,
              borderColor: c.ink,
            }}
          >
            <T lh={23}>Got it. Starting tonight.</T>
          </Col>
          <Row gap={4} style={{ justifyContent: 'flex-end' }}>
            <T size={12} lh={16} w={700} color={c.soft} style={{ flexShrink: 1 }}>
              6:42 pm · Delivered
            </T>
          </Row>
        </Col>
        <Col gap={3} style={{ alignSelf: 'flex-end', maxWidth: '82%', alignItems: 'flex-end' }}>
          <View
            style={{
              paddingVertical: 9,
              paddingHorizontal: 13,
              borderTopLeftRadius: 18,
              borderTopRightRadius: 18,
              borderBottomRightRadius: 4,
              borderBottomLeftRadius: 18,
              backgroundColor: c.white,
              borderWidth: 2.5,
              borderColor: c.ink,
              borderStyle: 'dashed',
            }}
          >
            <T lh={23}>Can I submit by Saturday?</T>
          </View>
          <Press row gap={4} onPress={() => later('Not sent · Tap to try again')} style={{ minHeight: 28 }}>
            <Icon name="alert" size={15} stroke={2.5} />
            <T size={13} w={800} style={{ flexShrink: 1 }}>
              Not sent · Tap to try again
            </T>
          </Press>
        </Col>
      </Body>
      <Row
        gap={8}
        style={{
          paddingTop: 10,
          paddingRight: 20,
          paddingBottom: 18,
          paddingLeft: 16,
          backgroundColor: c.white,
          borderTopWidth: 2.5,
          borderColor: c.ink,
        }}
      >
        <Press
          row
          label="Attach a file"
          onPress={() => later('Attach a file')}
          style={{ width: 44, height: 44, justifyContent: 'center' }}
        >
          <Icon name="clip" size={24} />
        </Press>
        <Row
          flex
          style={{
            height: 46,
            paddingHorizontal: 14,
            borderRadius: 23,
            backgroundColor: c.cream,
            borderWidth: 2.5,
            borderColor: c.ink,
          }}
        >
          <Input label="Message" placeholder="Message" />
        </Row>
        <Press
          row
          label="Send"
          onPress={() => later('Send')}
          style={{
            width: 46,
            height: 46,
            borderRadius: 23,
            backgroundColor: c.yellow,
            borderWidth: 2.5,
            borderColor: c.ink,
            ...shadow(3),
            justifyContent: 'center',
          }}
        >
          <Icon name="send" size={20} stroke={2.5} />
        </Press>
      </Row>
    </Screen>
  );
}
