import { useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { day, Note, useAction, useLoad } from '@/ui/data';
import { when } from '@/ui/exams';
import { Card, Link, replace, Row, T, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

import { type CalendarEvent, EventRow, kindName, upcoming } from './calendar';
import type { Notice } from './notices';
import { can, Heading, type Space } from './shared';

/** The institution's page: who it is, how to reach it, and what is new. */
export function Overview({ space }: { space: Space }) {
  const { user } = useAuth();
  const notices = useLoad<Notice[]>(`/announcements?institutionId=${space._id}`);
  const events = useLoad<CalendarEvent[]>(`/institutions/${space._id}/calendar`);
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  const { owner } = can(space);
  const latest = notices.data?.[0];
  const next = upcoming(events.data ?? []).slice(0, 3);
  const contact = [
    ['Email', space.email],
    ['Phone', space.phone],
    ['Website', space.website],
    ['Address', space.address],
  ].filter((x) => x[1]) as [string, string][];
  const leave = () =>
    run(async () => {
      await api.delete(`/institutions/${space._id}/members/${user?._id}`);
      replace('learn');
    });

  return (
    <>
      {space.status === 'Pending Approval' ? <Note icon="clock" text="Mindovia is checking this institution. It opens once it is approved." /> : null}
      {space.status === 'Rejected' ? (
        <Note bad text={space.reviewNote ? `Not approved: ${space.reviewNote}` : 'Mindovia did not approve this institution.'} />
      ) : null}
      <Card lift={5} gap={14}>
        <Row gap={10}>
          <Avatar uri={space.logo} name={space.name} size={58} bg={c.yellow} square />
          {(
            [
              ['Students', space.stats.students, c.blue],
              ['Teachers', space.stats.teachers, c.green],
              ['Classes', space.stats.classes, c.purple],
            ] as const
          ).map(([title, count, bg]) => (
            <Card key={title} bg={bg} pad={[6, 10]} radius={14} flex>
              <T size={20} lh={25} w={800}>
                {count}
              </T>
              <T size={12} lh={16} w={700} lines={1}>
                {title}
              </T>
            </Card>
          ))}
        </Row>
        {space.description ? (
          <T size={15} lh={22} w={600}>
            {space.description}
          </T>
        ) : null}
        {contact.map(([label, value]) => (
          <Row key={label} gap={10} style={{ alignItems: 'flex-start' }}>
            <T size={14} lh={20} w={700} color={c.soft} style={{ width: 70 }}>
              {label}
            </T>
            <T size={15} lh={20} w={600} style={{ flex: 1 }}>
              {value}
            </T>
          </Row>
        ))}
      </Card>
      {space.myRole === 'Teacher' && space.studentJoinCode ? (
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
      {space.myRole && !owner && user?.globalRole !== 'Institution Admin' ? (
        <>
          <Note bad text={error} />
          <Link
            title={busy ? 'Leaving…' : sure ? 'Tap again to leave' : 'Leave this institution'}
            onPress={() => (sure ? void leave() : setSure(true))}
            style={{ alignSelf: 'center', marginTop: 6 }}
          />
        </>
      ) : null}
    </>
  );
}
