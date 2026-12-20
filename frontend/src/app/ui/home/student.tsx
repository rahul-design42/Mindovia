import { View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { today, useLoad, Waiting } from '@/ui/data';
import { Body, BottomNav, Button, Card, go, Bell, Screen, T, Tag, TopBar } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Split } from '@/ui/wide';

type Dashboard = { performance: { testsCompleted: number; accuracy: number | null } };

/** Design 7: Student home */
export default function StudentHomeScreen() {
  const { user } = useAuth();
  const dash = useLoad<Dashboard>('/dashboard/student');
  const done = dash.data?.performance;
  return (
    <Screen size="page">
      <TopBar
        eyebrow={today()}
        title={`Hey, ${user?.displayName?.split(' ')[0] ?? ''}!`}
        right={<Bell />}
      />
      <Body gap={18}>
        <Split
          gap={18}
          main={
            <Card bg={c.yellow} pad={18} lift={5} gap={8}>
              <Tag title="YOUR GOAL" rotate={-3} spaced />
              <T size={26} lh={30} w={800} heading style={{ marginTop: 2 }}>
                {user?.targetExamination ? [user.targetExamination, user.targetYear].filter(Boolean).join(' ') : 'What are you preparing for?'}
              </T>
              <Button
                title={user?.targetExamination ? 'Start learning' : 'Set your goal'}
                dark
                arrow
                onPress={() => go(user?.targetExamination ? 'learn' : 'goal')}
                style={{ marginTop: 6 }}
              />
            </Card>
          }
          side={
            done ? (
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} flex>
                  <T size={14} lh={18} w={700}>
                    Exams taken
                  </T>
                  <T size={30} lh={36} w={800}>
                    {done.testsCompleted}
                  </T>
                </Card>
                <Card bg={c.green} pad={[12, 14]} radius={18} lift={4} flex>
                  <T size={14} lh={18} w={700}>
                    Accuracy
                  </T>
                  <T size={30} lh={36} w={800}>
                    {done.accuracy === null ? '–' : `${done.accuracy}%`}
                  </T>
                </Card>
              </View>
            ) : (
              <Waiting error={dash.error} retry={dash.reload} />
            )
          }
        />
      </Body>
      <BottomNav active="Home" />
    </Screen>
  );
}
