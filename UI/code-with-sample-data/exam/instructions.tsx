import { useState } from 'react';
import { CheckLine } from '@/ui/inputs';
import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Footer, go, Header, Run, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 24: Instructions */
export default function InstructionsScreen() {
  const [ready, setReady] = useState(true);
  return (
    <Screen>
      <Header title="Before you start" />
      <Body gap={18}>
        <T size={26} lh={30} w={800}>
          Prelims mixed practice · Mock 7
        </T>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Questions
            </T>
            <T size={30} lh={36} w={800}>
              100
            </T>
          </Card>
          <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Time
            </T>
            <T size={30} lh={36} w={800}>
              {'2'}
              <Run size={18} w={700}>
                {' h'}
              </Run>
            </T>
          </Card>
          <Card bg={c.purple} pad={[12, 14]} radius={18} lift={4} flex>
            <T size={14} lh={18} w={700}>
              Marks
            </T>
            <T size={30} lh={36} w={800}>
              200
            </T>
          </Card>
        </View>
        <Card pad={16} lift={5} gap={12}>
          <T size={19} lh={24} w={800}>
            Good to know
          </T>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Tile size={24} bg={c.green}>
              <Icon name="check" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              +2 for a right answer, −0.66 for a wrong one
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Tile size={24} bg={c.green}>
              <Icon name="check" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              Skipped questions cost nothing
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Tile size={24} bg={c.green}>
              <Icon name="check" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              Answers save as you go, even without internet
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Tile size={24} bg={c.yellow}>
              <Icon name="eye" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              Leaving the exam screen is noted for your teacher
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Tile size={24} bg={c.yellow}>
              <Icon name="clock" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              The exam submits by itself when time runs out
            </T>
          </View>
        </Card>
        <CheckLine title="I have read this and I am ready" on={ready} onChange={setReady} />
      </Body>
      <Footer>
        <Button title="Start exam" dark arrow flex onPress={() => ready && go('attempt')} style={{ opacity: ready ? 1 : 0.4 }} />
      </Footer>
    </Screen>
  );
}
