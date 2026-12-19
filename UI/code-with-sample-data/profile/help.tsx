import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Field, Header, later, Link, Press, Row, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 54: Help and privacy */
export default function HelpScreen() {
  return (
    <Screen>
      <Header title="Help" />
      <Body gap={13}>
        <Field icon="search" placeholder="What do you need help with?" />
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Common questions
          </T>
        </Row>
        <Press row gap={12} onPress={() => later('My PDF did not import correctly')} style={{ minHeight: 44 }}>
          <Tile size={40} bg={c.yellow}>
            <Icon name="info" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              My PDF did not import correctly
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press row gap={12} onPress={() => later('How is negative marking counted?')} style={{ minHeight: 44 }}>
          <Tile size={40} bg={c.yellow}>
            <Icon name="info" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              How is negative marking counted?
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press row gap={12} onPress={() => later('I cannot find my institution')} style={{ minHeight: 44 }}>
          <Tile size={40} bg={c.yellow}>
            <Icon name="info" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              I cannot find my institution
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press row gap={12} onPress={() => later('How do I restore a deleted account?')} style={{ minHeight: 44 }}>
          <Tile size={40} bg={c.yellow}>
            <Icon name="info" />
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              How do I restore a deleted account?
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Card bg={c.blue} lift={4} gap={10}>
          <T size={17} w={800}>
            Your privacy, in short
          </T>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Tile size={24}>
              <Icon name="lock" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              Chats are encrypted on our servers. They are not end-to-end encrypted.
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Tile size={24}>
              <Icon name="eye" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              Teachers see your results only for their own exams.
            </T>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <Tile size={24}>
              <Icon name="download" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              You can ask for a copy of your data, or delete it.
            </T>
          </View>
          <Link
            title="Read the full privacy policy"
            onPress={() => later('Read the full privacy policy')}
            style={{ alignSelf: 'flex-start' }}
          />
        </Card>
        <Button title="Contact support" icon="chat" height={48} onPress={() => later('Contact support')} />
      </Body>
    </Screen>
  );
}
