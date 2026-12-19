import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, BottomNav, Col, Field, go, IconButton, Press, Screen, T, Tabs, Tile, TopBar } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 45: Inbox */
export default function InboxScreen() {
  return (
    <Screen>
      <TopBar
        eyebrow="Chats"
        title="Messages"
        right={<IconButton icon="pencil" label="New message" onPress={() => go('findPeople')} bg={c.yellow} />}
      />
      <Body gap={16}>
        <Field icon="search" placeholder="Search chats" />
        <Tabs items={['Chats', 'Groups', 'Requests 2', 'Archived']} />
        <Press row gap={12} onPress={() => go('conversation')}>
          <Tile size={48} bg={c.purple} radius={24}>
            <T size={17} lh={19} w={800}>
              RI
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Dr. Raghavendra Subramanian Iyer
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Shared an exam: Polity practice set 4
            </T>
          </Col>
          <Col gap={2} style={{ alignItems: 'flex-end' }}>
            <T size={12} lh={16} w={700} color={c.soft}>
              6:42 pm
            </T>
            <View
              style={{
                minWidth: 22,
                height: 22,
                paddingHorizontal: 5,
                borderRadius: 11,
                backgroundColor: c.pink,
                borderWidth: 2,
                borderColor: c.ink,
              }}
            >
              <T size={12} lh={18} w={800} center>
                2
              </T>
            </View>
          </Col>
        </Press>
        <Press row gap={12} onPress={() => go('conversation')}>
          <Tile size={48} bg={c.green} radius={24}>
            <T size={17} lh={19} w={800}>
              PB
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Polity batch B
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Kavya: कल की क्लास कितने बजे है?
            </T>
          </Col>
          <Col gap={2} style={{ alignItems: 'flex-end' }}>
            <T size={12} lh={16} w={700} color={c.soft}>
              5:10 pm
            </T>
            <View
              style={{
                minWidth: 22,
                height: 22,
                paddingHorizontal: 5,
                borderRadius: 11,
                backgroundColor: c.pink,
                borderWidth: 2,
                borderColor: c.ink,
              }}
            >
              <T size={12} lh={18} w={800} center>
                5
              </T>
            </View>
          </Col>
        </Press>
        <Press row gap={12} onPress={() => go('conversation')}>
          <Tile size={48} bg={c.coral} radius={24}>
            <T size={17} lh={19} w={800}>
              KR
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Kavya Raghunathan
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              You: See you at the library
            </T>
          </Col>
          <Col gap={2} style={{ alignItems: 'flex-end' }}>
            <T size={12} lh={16} w={700} color={c.soft}>
              3:02 pm
            </T>
            <Icon name="check" size={16} stroke={2.5} color={c.soft} />
          </Col>
        </Press>
        <Press row gap={12} onPress={() => go('conversation')}>
          <Tile size={48} bg={c.blue} radius={24}>
            <T size={17} lh={19} w={800}>
              MT
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Mock test buddies
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Arjun: 121 this time!
            </T>
          </Col>
          <Col gap={2} style={{ alignItems: 'flex-end' }}>
            <T size={12} lh={16} w={700} color={c.soft}>
              Yesterday
            </T>
            <View style={{ height: 22 }} />
          </Col>
        </Press>
        <Press row gap={12} onPress={() => go('conversation')}>
          <Tile size={48} bg={c.yellow} radius={24}>
            <T size={17} lh={19} w={800}>
              SP
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              S. Parthasarathy
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Map work is due on Tuesday
            </T>
          </Col>
          <Col gap={2} style={{ alignItems: 'flex-end' }}>
            <T size={12} lh={16} w={700} color={c.soft}>
              Tue
            </T>
            <Icon name="mute" size={16} stroke={2.5} color={c.soft} />
          </Col>
        </Press>
        <Press row gap={12} onPress={() => go('conversation')}>
          <Tile size={48} radius={24}>
            <T size={17} lh={19} w={800}>
              ZR
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Zoya Fatima Rizvi
            </T>
            <T size={14} lh={18} w={600} color={c.soft} lines={1}>
              Thanks, that helped
            </T>
          </Col>
          <Col gap={2} style={{ alignItems: 'flex-end' }}>
            <T size={12} lh={16} w={700} color={c.soft}>
              Mon
            </T>
            <View style={{ height: 22 }} />
          </Col>
        </Press>
      </Body>
      <BottomNav active="Messages" />
    </Screen>
  );
}
