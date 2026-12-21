import { day, useLoad } from '@/ui/data';
import { when } from '@/ui/exams';
import { Card, T, Tag } from '@/ui/kit';
import { c } from '@/ui/theme';

import { type CalendarEvent, EventRow, kindName, upcoming } from './calendar';
import type { Notice } from './notices';
import { can, Heading, type Space } from './shared';

/** What is new in the institution, under or beside the tiles of its front page. Null when there is nothing. */
export function useOverview(space?: Space | null) {
  const notices = useLoad<Notice[]>(space ? `/announcements?institutionId=${space._id}` : null);
  const events = useLoad<CalendarEvent[]>(space ? `/institutions/${space._id}/calendar` : null);
  const latest = notices.data?.[0];
  const next = upcoming(events.data ?? []).slice(0, 3);
  if (!space) return null;
  const code = !space.viewing && space.studentJoinCode && !can(space).holds('settings');
  const asking = (!notices.data && !notices.error) || (!events.data && !events.error);
  if (!asking && !code && !latest && !next.length) return null;
  return (
    <>
      {/* Those who change settings find the codes there. Others who may hand out the student code see it here. */}
      {code ? (
        <Card bg={c.yellow} lift={4} gap={2}>
          <T size={14} lh={18} w={600}>
            Student join code
          </T>
          <T size={28} lh={34} w={800} style={{ letterSpacing: 3 }}>
            {space.studentJoinCode}
          </T>
        </Card>
      ) : null}
      {latest ? (
        <Card bg={c.blue} lift={5} gap={6}>
          <Tag title="LATEST NOTICE" rotate={-2} spaced style={{ alignSelf: 'flex-start' }} />
          <T size={18} lh={24} w={800}>
            {latest.title}
          </T>
          <T size={15} lh={21} w={600} lines={3}>
            {latest.message}
          </T>
          <T size={14} lh={18} w={600}>
            {[latest.author?.displayName, day(latest.createdAt)].filter(Boolean).join(' · ')}
          </T>
        </Card>
      ) : null}
      {next.length ? (
        <>
          <Heading title="Coming up" />
          {next.map((e) => (
            <EventRow key={e._id} title={e.title} at={e.date} note={[kindName(e.eventType), when(e.date)].join(' · ')} />
          ))}
        </>
      ) : null}
    </>
  );
}
