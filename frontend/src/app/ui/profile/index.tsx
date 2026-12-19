import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Body, BottomNav, Button, Card, Col, go, MenuRow, Row, Screen, T, Tag, TopBar } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

/** Design 51: My profile */
export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const admin = user?.globalRole === 'Platform Admin';
  const [leaving, setLeaving] = useState(false);
  const city = user?.preferences?.city;
  const goal = [user?.targetExamination, user?.targetYear].filter(Boolean).join(' ');
  return (
    <Screen>
      <TopBar eyebrow={user?.globalRole ?? ''} title={admin ? 'Settings' : 'Profile'} />
      <Body gap={16}>
        <Card bg={c.yellow} pad={16} lift={5} gap={12}>
          <Row gap={14}>
            <Avatar uri={user?.avatar} name={user?.displayName} size={68} bg={c.blue} />
            <Col gap={2} flex>
              <T size={21} lh={26} w={800}>
                {user?.displayName}
              </T>
              <T size={14} lh={18} w={600}>
                {[`@${user?.username}`, city].filter(Boolean).join(' · ')}
              </T>
            </Col>
          </Row>
          {admin ? <Tag title="Platform admin" style={{ maxWidth: '100%' }} /> : null}
        </Card>
        <Card lift={5} gap={12}>
          <T size={19} lh={24} w={800} heading>
            Your account
          </T>
          <MenuRow icon="pencil" bg={c.blue} title="Edit profile" note="Name, photo and city" onPress={() => go('editProfile')} />
          {user?.globalRole === 'Student' ? (
            <MenuRow icon="star" bg={c.green} title="Exam goal" note={goal || 'Not set'} onPress={() => go('goal')} />
          ) : null}
          <MenuRow icon="lock" bg={c.yellow} title="Account and security" note="Password and devices" onPress={() => go('account')} />
        </Card>
        {admin ? (
          <Card lift={5} gap={12}>
            <T size={19} lh={24} w={800} heading>
              Platform
            </T>
            <MenuRow icon="gear" bg={c.purple} title="Platform settings" note="Maintenance, announcements, admin team" onPress={() => go('adminSettings')} />
          </Card>
        ) : null}
        <Card lift={5} gap={12}>
          <T size={19} lh={24} w={800} heading>
            Support
          </T>
          <MenuRow icon="info" bg={c.coral} title="Help" note="Common questions" onPress={() => go('help')} />
        </Card>
        <Button
          title={leaving ? 'Signing out…' : 'Sign out'}
          icon="exit"
          height={48}
          off={leaving}
          onPress={() => {
            setLeaving(true);
            void signOut();
          }}
        />
      </Body>
      <BottomNav active="Profile" />
    </Screen>
  );
}
