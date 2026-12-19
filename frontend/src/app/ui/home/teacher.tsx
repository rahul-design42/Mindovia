import { View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { type Membership, today, useLoad, Waiting } from '@/ui/data';
import { Body, BottomNav, Card, go, IconButton, MenuRow, Screen, T, TopBar } from '@/ui/kit';
import { c } from '@/ui/theme';

type Dashboard = { analytics: { classesManaged: number; totalStudents: number } };

/** Design 8: Teacher home */
export default function TeacherHomeScreen() {
  const { user } = useAuth();
  const dash = useLoad<Dashboard>('/dashboard/teacher');
  const spaces = useLoad<Membership[]>('/institutions/memberships');
  const retry = () => {
    void dash.reload();
    void spaces.reload();
  };
  return (
    <Screen>
      <TopBar
        eyebrow={today()}
        title={`Hey, ${user?.displayName ?? ''}!`}
        right={<IconButton icon="bell" label="Notifications" onPress={() => go('notifications')} />}
      />
      <Body gap={18}>
        {!dash.data || !spaces.data ? (
          <Waiting error={dash.error ?? spaces.error} retry={retry} />
        ) : (
          <>
            {spaces.data.length === 0 ? (
              <Card lift={5} gap={12}>
                <T size={19} lh={24} w={800} heading>
                  Start teaching
                </T>
                <MenuRow icon="plus" bg={c.green} title="Join an institution" note="With its teacher code" onPress={() => go('joinCode')} />
                <MenuRow
                  icon="person"
                  bg={c.yellow}
                  title="Teach on your own"
                  note="A space for your own students"
                  onPress={() => go('createInstitution', { solo: '1' })}
                />
              </Card>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
                <T size={14} lh={18} w={700}>
                  Your classes
                </T>
                <T size={30} lh={36} w={800}>
                  {dash.data.analytics.classesManaged}
                </T>
              </Card>
              <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
                <T size={14} lh={18} w={700}>
                  Your students
                </T>
                <T size={30} lh={36} w={800}>
                  {dash.data.analytics.totalStudents}
                </T>
              </Card>
            </View>
          </>
        )}
      </Body>
      <BottomNav active="Home" />
    </Screen>
  );
}
