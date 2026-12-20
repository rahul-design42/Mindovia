import { Icon } from '@/ui/icons';
import { Body, Button, Card, Footer, Link, replace, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 6: Restore account */
export default function RestoreAccountScreen() {
  return (
    <Screen>
      <Body top={56} gap={18} right={26}>
        <Tag title="DELETION SCHEDULED" bg={c.pink} rotate={-3} spaced />
        <T size={30} lh={36} w={800}>
          Your account is set to be deleted on 24 Dec 2026
        </T>
        <Card bg={c.green} lift={5} gap={10}>
          <T size={19} lh={24} w={800}>
            Everything is still here
          </T>
          <Row gap={10}>
            <Tile size={24}>
              <Icon name="check" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              12 exams and 48 attempts
            </T>
          </Row>
          <Row gap={10}>
            <Tile size={24}>
              <Icon name="check" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              Your revision list and bookmarks
            </T>
          </Row>
          <Row gap={10}>
            <Tile size={24}>
              <Icon name="check" size={14} stroke={3.5} />
            </Tile>
            <T w={600} style={{ flexShrink: 1 }}>
              Chats and 2 institution memberships
            </T>
          </Row>
        </Card>
        <T w={600} color={c.soft}>
          Restore it now and nothing changes. If you do nothing, all of it is removed for good on that date.
        </T>
      </Body>
      <Footer column>
        <Button title="Restore my account" dark arrow onPress={() => replace('studentHome')} />
        <Button title="Keep the deletion" height={48} onPress={() => replace('welcome')} />
        <Link title="Sign out" onPress={() => replace('welcome')} style={{ alignSelf: 'center' }} />
      </Footer>
    </Screen>
  );
}
