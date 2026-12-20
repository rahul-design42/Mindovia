import { useState } from 'react';
import { CheckMark } from '@/ui/inputs';
import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Col, Field, Footer, go, Header, later, Press, Row, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

const PEOPLE = [
  { id: 'KR', name: 'Kavya Raghunathan', group: 'Polity batch B', bg: c.coral },
  { id: 'AM', name: 'Arjun Mehta', group: 'Geography foundation', bg: c.blue },
  { id: 'ZR', name: 'Zoya Fatima Rizvi', group: 'Geography foundation', bg: c.white },
  { id: 'PD', name: 'Priya Deshpande', group: 'Polity batch B', bg: c.yellow },
  { id: 'MS', name: 'Mohammed Irfanuddin Siddiqui', group: 'Polity batch B', bg: c.green },
];

/** Design 48: Create group */
export default function CreateGroupScreen() {
  const [picked, setPicked] = useState(['KR', 'AM', 'ZR']);
  const toggle = (id: string) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  return (
    <Screen>
      <Header title="New group" />
      <Body>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
          <Press
            row
            label="Add a group photo"
            onPress={() => later('Add a group photo')}
            style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              backgroundColor: c.blue,
              borderWidth: 2.5,
              borderColor: c.ink,
              justifyContent: 'center',
            }}
          >
            <Icon name="image" size={24} />
          </Press>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Field label="Group name" initial="Mock test buddies" />
          </View>
        </View>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Add people
          </T>
        </Row>
        <Row gap={8} style={{ flexWrap: 'wrap' }}>
          {PEOPLE.filter((p) => picked.includes(p.id)).map((p) => (
            <Press
              key={p.id}
              row
              gap={4}
              label={`Remove ${p.name}`}
              onPress={() => toggle(p.id)}
              style={{
                height: 34,
                paddingHorizontal: 10,
                borderRadius: 17,
                backgroundColor: p.bg,
                borderWidth: 2,
                borderColor: c.ink,
              }}
            >
              <T size={14} w={800}>
                {p.name.split(' ')[0]}
              </T>
              <Icon name="close" size={14} stroke={3.5} />
            </Press>
          ))}
        </Row>
        <Field icon="search" placeholder="Search your contacts" />
        {PEOPLE.map((p) => (
          <Press
            key={p.id}
            row
            gap={12}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: picked.includes(p.id) }}
            onPress={() => toggle(p.id)}
          >
            <Tile size={44} radius={22} bg={p.bg}>
              <T size={15} lh={17} w={800}>
                {p.id}
              </T>
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                {p.name}
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                {p.group}
              </T>
            </Col>
            <CheckMark on={picked.includes(p.id)} />
          </Press>
        ))}
      </Body>
      <Footer>
        <Button title={`Create group of ${picked.length + 1}`} dark arrow flex onPress={() => go('conversation')} />
      </Footer>
    </Screen>
  );
}
