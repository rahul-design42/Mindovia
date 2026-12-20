import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import api from '@/services/api';
import { day, Empty, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { ReasonDialog } from '@/ui/dialog';
import { Body, Button, Card, Col, Field, go, Header, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

type Item = {
  _id: string;
  name: string;
  institutionType: string;
  city?: string;
  createdAt: string;
  owner: { displayName: string; email: string } | null;
};
type Report = {
  _id: string;
  kind: 'user' | 'message' | 'institution';
  reason: string;
  description: string;
  snapshot: string;
  createdAt: string;
  reporter: { _id: string; displayName: string } | null;
  about: { _id: string; name: string; avatar: string; institution: boolean; suspended: boolean } | null;
  times: number;
};
export const REASONS: Record<string, string> = {
  spam: 'Spam',
  harassment: 'Harassment',
  inappropriate: 'Inappropriate',
  cheating: 'Cheating',
  fake: 'Fake',
  other: 'Something else',
};

/** Design 57: Moderation. What waits for an admin's answer: new institutions, and reports from people. */
export default function AdminModerationScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState(params.tab === '1' ? 1 : 0);
  const places = useLoad<Item[]>('/institutions/admin/review');
  const reports = useLoad<Report[]>('/admin/reports');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [suspending, setSuspending] = useState<Report | null>(null);
  const action = useAction();

  const decide = (item: Item, approve: boolean) =>
    action.run(async () => {
      await api.post(`/institutions/admin/${item._id}/decision`, { approve, note: approve ? '' : notes[item._id] });
      await places.reload();
    });
  const resolve = async (r: Report, what: 'dismiss' | 'remove' | 'suspend', reason?: string) => {
    const done = await action.run(async () => {
      await api.post(`/admin/reports/${r._id}/resolve`, { action: what, reason });
      await reports.reload();
    });
    if (done) setSuspending(null);
  };
  const count = (n?: number) => (n === undefined ? '' : ` (${n})`);

  return (
    <Screen size="page">
      <Header title="Moderation" />
      <Body>
        <Tabs items={[`Institutions${count(places.data?.length)}`, `Reports${count(reports.data?.length)}`]} initial={tab} onChange={setTab} />
        <Note bad text={suspending ? '' : action.error} />
        {tab === 0 ? (
          <>
            {!places.data ? <Waiting error={places.error} retry={places.reload} /> : null}
            {places.data?.length === 0 ? <Empty icon="check" title="All clear" text="No institution is waiting for approval." /> : null}
            <Grid min={440}>
              {places.data?.map((item) => (
                <Card key={item._id} pad={[16, 18]} lift={5} gap={10}>
                  <T size={19} lh={24} w={800}>
                    {item.name}
                  </T>
                  <T size={15} lh={21} w={600} color={c.soft}>
                    {[item.institutionType, item.city, `sent ${day(item.createdAt)}`].filter(Boolean).join(' · ')}
                  </T>
                  <T size={15} lh={21} w={600}>
                    {item.owner ? `${item.owner.displayName} · ${item.owner.email}` : 'The owner’s account is gone'}
                  </T>
                  <Field
                    label="Reason, if you reject it (the owner sees this)"
                    value={notes[item._id] ?? ''}
                    onChangeText={(v) => setNotes({ ...notes, [item._id]: v })}
                    maxLength={500}
                  />
                  <Row gap={12}>
                    <Button title="Reject" bg={c.coral} height={46} flex off={action.busy} onPress={() => decide(item, false)} />
                    <Button title="Approve" icon="check" bg={c.green} height={46} flex off={action.busy} onPress={() => decide(item, true)} />
                  </Row>
                </Card>
              ))}
            </Grid>
          </>
        ) : (
          <>
            {!reports.data ? <Waiting error={reports.error} retry={reports.reload} /> : null}
            {reports.data?.length === 0 ? <Empty icon="check" title="All clear" text="No report is waiting for an answer." /> : null}
            <Grid min={440}>
              {reports.data?.map((r) => (
                <Card key={r._id} pad={[16, 18]} lift={5} gap={10}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={r.about?.name ?? 'Gone'}
                    disabled={!r.about}
                    onPress={() => go(r.about!.institution ? 'adminInstitution' : 'adminUser', { id: r.about!._id })}
                  >
                    <Row gap={12}>
                      <Avatar uri={r.about?.avatar} name={r.about?.name ?? '?'} size={44} bg={c.coral} square={r.about?.institution} />
                      <Col flex>
                        <T size={18} lh={23} w={800} lines={1}>
                          {r.about?.name ?? 'Deleted'}
                        </T>
                        <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                          {r.kind === 'message' ? 'A message they sent' : r.kind === 'institution' ? 'Institution' : 'Person'}
                        </T>
                        <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                          {`Reported by ${r.reporter?.displayName ?? 'a deleted account'} · ${day(r.createdAt)}`}
                        </T>
                      </Col>
                    </Row>
                  </Pressable>
                  <Row gap={8} style={{ flexWrap: 'wrap' }}>
                    <Tag title={REASONS[r.reason] ?? r.reason} bg={c.yellow} />
                    {r.times > 1 ? <Tag title={`Reported ${r.times} times`} bg={c.coral} /> : null}
                    {r.about?.suspended ? <Tag title="Already suspended" /> : null}
                  </Row>
                  {r.snapshot ? (
                    <View style={{ paddingLeft: 10, paddingVertical: 4, borderLeftWidth: 4, borderColor: c.ink }}>
                      <T size={15} lh={21} w={500}>
                        {r.snapshot}
                      </T>
                    </View>
                  ) : null}
                  {r.description ? (
                    <T size={15} lh={21} w={600} color={c.soft}>
                      “{r.description}”
                    </T>
                  ) : null}
                  <Row gap={8} style={{ flexWrap: 'wrap' }}>
                    {r.kind === 'message' ? (
                      <Button title="Delete message" height={44} off={action.busy} onPress={() => resolve(r, 'remove')} style={{ width: '100%' }} />
                    ) : null}
                    <Button title="Dismiss" height={44} flex off={action.busy} onPress={() => resolve(r, 'dismiss')} />
                    {r.about && !r.about.suspended ? (
                      <Button title="Suspend" height={44} flex bg={c.coral} off={action.busy} onPress={() => setSuspending(r)} />
                    ) : null}
                  </Row>
                </Card>
              ))}
            </Grid>
          </>
        )}
      </Body>
      <ReasonDialog
        open={!!suspending}
        title={`Suspend ${suspending?.about?.name}?`}
        text={
          suspending?.about?.institution
            ? 'Nobody new can join and nothing new is published until it is restored.'
            : 'They are signed out everywhere and cannot sign in until restored.'
        }
        yes="Suspend"
        busy={action.busy}
        error={action.error}
        onNo={() => setSuspending(null)}
        onYes={(reason) => void resolve(suspending!, 'suspend', reason)}
      />
    </Screen>
  );
}
