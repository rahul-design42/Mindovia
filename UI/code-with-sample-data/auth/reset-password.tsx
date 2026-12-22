import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Field, Footer, Header, Progress, replace, Row, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 5: Reset password */
export default function ResetPasswordScreen() {
  return (
    <Screen>
      <Header title="Reset password" subtitle="Step 3 of 3 · New password" />
      <Row gap={6} style={{ marginTop: 12, marginRight: 24, marginLeft: 20 }}>
        <View
          style={{
            flex: 1,
            minWidth: 0,
            height: 10,
            borderRadius: 5,
            borderWidth: 2,
            borderColor: c.ink,
            backgroundColor: c.pink,
          }}
        />
        <View
          style={{
            flex: 1,
            minWidth: 0,
            height: 10,
            borderRadius: 5,
            borderWidth: 2,
            borderColor: c.ink,
            backgroundColor: c.pink,
          }}
        />
        <View
          style={{
            flex: 1,
            minWidth: 0,
            height: 10,
            borderRadius: 5,
            borderWidth: 2,
            borderColor: c.ink,
            backgroundColor: c.pink,
          }}
        />
      </Row>
      <Body top={22}>
        <T size={28} lh={34} w={800}>
          Choose a new password
        </T>
        <Field label="New password" secure initial="mindoviaa-demo" />
        <Col gap={4}>
          <Progress value={80} color={c.green} label="Strong password" height={12} />
          <T size={14} lh={18} w={600}>
            Strong
          </T>
        </Col>
        <Field label="Type it again" secure initial="mindoviaa-demo" right={null} />
        <Card lift={4} gap={8}>
          <Row gap={10}>
            <Tile size={24} bg={c.green}>
              <Icon name="check" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              At least 10 characters
            </T>
          </Row>
          <Row gap={10}>
            <Tile size={24} bg={c.green}>
              <Icon name="check" size={14} stroke={3.5} />
            </Tile>
            <T w={600}>Has a number</T>
          </Row>
          <Row gap={10}>
            <Tile size={24} bg={c.green}>
              <Icon name="check" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              Matches the one above
            </T>
          </Row>
        </Card>
        <T size={14} lh={18} w={600} color={c.soft}>
          Saving will sign you out on your other devices.
        </T>
      </Body>
      <Footer>
        <Button title="Save new password" dark arrow flex onPress={() => replace('signIn')} />
      </Footer>
    </Screen>
  );
}
