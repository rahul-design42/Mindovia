import { useLocalSearchParams } from 'expo-router';

import { Waiting } from '@/ui/data';
import { Body, Header, Screen } from '@/ui/kit';
import { Record } from '@/ui/space/attendance';

/** One student's attendance in an institution. Params: id (institution); user and name when staff look at a student. */
export default function AttendanceRecordScreen() {
  const { id, user, name } = useLocalSearchParams<{ id?: string; user?: string; name?: string }>();
  return (
    <Screen size="page">
      <Header title="Attendance" subtitle={name} />
      <Body>{id ? <Record institution={id} student={user} /> : <Waiting error="Open it from your institution." retry={() => {}} />}</Body>
    </Screen>
  );
}
