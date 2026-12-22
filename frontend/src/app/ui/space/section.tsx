import { useLocalSearchParams } from 'expo-router';

import { useLoad, Waiting } from '@/ui/data';
import { Body, Header, Screen } from '@/ui/kit';
import { Attendance } from '@/ui/space/attendance';
import { Calendar } from '@/ui/space/calendar';
import { Classes } from '@/ui/space/classes';
import { Exams } from '@/ui/space/exams';
import { Fees } from '@/ui/space/fees';
import { Homework } from '@/ui/space/homework';
import { Library } from '@/ui/space/library';
import { Notices } from '@/ui/space/notices';
import { People } from '@/ui/space/people';
import type { Space } from '@/ui/space/shared';

/** One part of an institution, opened from a tile on its front page. Params: id, part (Classes, Exams, Library, Homework, Attendance, Fees, Notices, Calendar or People); classId narrows Library and Homework to one class. */
export default function SpaceSectionScreen() {
  const { id, part, classId } = useLocalSearchParams<{ id?: string; part?: string; classId?: string }>();
  const { data: found, error, viewing, reload } = useLoad<Space>(id ? `/learning/space/${id}` : null);
  const data = found && { ...found, viewing };
  return (
    <Screen size="page">
      <Header title={part ?? 'Institution'} subtitle={data?.name} />
      <Body>
        {!data ? (
          <Waiting error={id ? error : 'Open an institution from the Learn tab.'} retry={reload} />
        ) : part === 'Classes' ? (
          <Classes space={data} />
        ) : part === 'Exams' ? (
          <Exams space={data} />
        ) : part === 'Library' ? (
          <Library space={data} classId={classId} />
        ) : part === 'Homework' ? (
          <Homework space={data} classId={classId} />
        ) : part === 'Attendance' ? (
          <Attendance space={data} />
        ) : part === 'Fees' ? (
          <Fees space={data} />
        ) : part === 'Notices' ? (
          <Notices space={data} />
        ) : part === 'Calendar' ? (
          <Calendar space={data} />
        ) : (
          <People space={data} onChange={reload} />
        )}
      </Body>
    </Screen>
  );
}
