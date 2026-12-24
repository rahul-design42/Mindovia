import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { day, useLoad } from '@/ui/data';
import { when } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Card, Col, go, IconButton, Link, Press, Row, T } from '@/ui/kit';
import { c } from '@/ui/theme';

import { type CalendarEvent, EventRow, kindName, upcoming } from './calendar';
import type { Notice } from './notices';
import { can, type Space } from './shared';

/** What is new in the institution, styled as a calm, executive dashboard panel. */
export function useOverview(space?: Space | null) {
  const notices = useLoad<Notice[]>(space ? `/announcements?institutionId=${space._id}` : null);
  const events = useLoad<CalendarEvent[]>(space ? `/institutions/${space._id}/calendar` : null);
  const [copied, setCopied] = useState(false);

  const latest = notices.data?.[0];
  const next = upcoming(events.data ?? []).slice(0, 3);
  if (!space) return null;
  const code = !space.viewing && space.studentJoinCode && !can(space).holds('settings');
  const asking = (!notices.data && !notices.error) || (!events.data && !events.error);
  if (!asking && !code && !latest && !next.length) return null;

  return (
    <Col gap={12}>
      {code ? (
        <Card bg={c.cream} lift={3} pad={[12, 14]} radius={18} gap={0}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Col gap={2}>
              <T size={11} lh={14} w={800} color={c.soft} style={s.eyebrow}>
                STUDENT JOIN CODE
              </T>
              <T size={22} lh={28} w={800} style={{ letterSpacing: 2.5 }}>
                {space.studentJoinCode}
              </T>
            </Col>
            <IconButton
              icon={copied ? 'check' : 'copy'}
              label="Copy join code"
              bg={copied ? c.green : c.yellow}
              onPress={async () => {
                await Clipboard.setStringAsync(space.studentJoinCode!);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
            />
          </Row>
        </Card>
      ) : null}

      {latest ? (
        <Col gap={8}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 }}>
            <T size={11} lh={14} w={800} color={c.soft} style={s.eyebrow}>
              LATEST NOTICE
            </T>
            <Link title="View all" onPress={() => go('spaceSection', { id: space._id, part: 'Notices' })} />
          </Row>
          <Press onPress={() => go('spaceSection', { id: space._id, part: 'Notices' })}>
            <Card lift={3} pad={[0, 0]} gap={0} radius={18} style={{ overflow: 'hidden' }}>
              <Row style={{ alignItems: 'stretch' }}>
                <View style={s.accentBar} />
                <Col flex gap={4} style={s.noticeBody}>
                  <T size={15} lh={20} w={800} lines={1}>
                    {latest.title}
                  </T>
                  <T size={13} lh={18} w={600} color={c.soft} lines={2}>
                    {latest.message}
                  </T>
                  <Row gap={6} style={{ alignItems: 'center', marginTop: 2 }}>
                    <Icon name="horn" size={12} color={c.soft} />
                    <T size={12} lh={15} w={600} color={c.soft} lines={1}>
                      {[latest.author?.displayName, day(latest.createdAt)].filter(Boolean).join(' · ')}
                    </T>
                  </Row>
                </Col>
              </Row>
            </Card>
          </Press>
        </Col>
      ) : null}

      {next.length ? (
        <Col gap={8}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 }}>
            <T size={11} lh={14} w={800} color={c.soft} style={s.eyebrow}>
              COMING UP
            </T>
            <Link title="Calendar" onPress={() => go('spaceSection', { id: space._id, part: 'Calendar' })} />
          </Row>
          <Col gap={8}>
            {next.map((e) => (
              <EventRow key={e._id} title={e.title} at={e.date} note={[kindName(e.eventType), when(e.date)].join(' · ')} />
            ))}
          </Col>
        </Col>
      ) : null}
    </Col>
  );
}

const s = StyleSheet.create({
  eyebrow: {
    letterSpacing: 1.1,
  },
  accentBar: {
    width: 5,
    backgroundColor: c.coral,
  },
  noticeBody: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
});
