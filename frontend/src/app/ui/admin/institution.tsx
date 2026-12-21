import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Facts, placeState } from '@/ui/admin';
import { day, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm, ReasonDialog } from '@/ui/dialog';
import { Body, Button, Card, Col, go, Header, MenuRow, Screen, T, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

type Detail = {
  _id: string;
  name: string;
  institutionType: string;
  city: string;
  description: string;
  website: string;
  email: string;
  phone: string;
  logo: string;
  status: string;
  reviewNote: string;
  createdAt: string;
  owner: { _id: string; displayName: string; email: string; account: boolean } | null;
  counts: { students: number; teachers: number; classes: number; exams: number; reports: number };
  can: { suspend: boolean; restore: boolean };
};

/** One institution, as a platform admin sees it. */
export default function AdminInstitutionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: i, error, reload } = useLoad<Detail>(`/admin/institutions/${id}`);
  const [suspending, setSuspending] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const action = useAction();
  const act = async (work: () => Promise<unknown>) => {
    const done = await action.run(async () => {
      await work();
      await reload();
    });
    if (done) {
      setSuspending(false);
      setRestoring(false);
    }
  };
  if (!i) {
    return (
      <Screen>
        <Header title="Institution" />
        <Body>
          <Waiting error={error} retry={reload} />
        </Body>
      </Screen>
    );
  }
  const st = placeState(i.status);
  return (
    <Screen>
      <Header title="Institution" />
      <Body gap={14}>
        <Note bad text={action.error} />
        <Card bg={c.purple} lift={5} pad={[18, 16]} gap={10} style={{ alignItems: 'center' }}>
          <Avatar uri={i.logo} name={i.name} size={84} bg={c.white} square />
          <Col gap={2} style={{ alignItems: 'center' }}>
            <T size={23} lh={29} w={800} heading center>
              {i.name}
            </T>
            <T size={15} lh={20} w={600} center>
              {[i.institutionType, i.city].filter(Boolean).join(' · ')}
            </T>
          </Col>
          <Tag title={st.tag} bg={st.bg} style={{ alignSelf: 'center' }} />
        </Card>
        {i.reviewNote && i.status !== 'Active' ? <Note bad text={`${st.tag}: ${i.reviewNote}`} /> : null}
        {i.status === 'Pending Approval' ? (
          <MenuRow icon="flag" bg={c.yellow} title="Waiting for approval" note="Answer it in Moderation" onPress={() => go('adminModeration')} />
        ) : null}

        {i.description ? (
          <T size={15} lh={22} w={500}>
            {i.description}
          </T>
        ) : null}
        <Card lift={4} pad={[14, 16]}>
          <Facts
            items={[
              ['Students', i.counts.students],
              ['Teachers', i.counts.teachers],
              ['Classes', i.counts.classes],
              ['Exams published', i.counts.exams],
              ['Times reported', i.counts.reports],
              ['Opened', day(i.createdAt)],
              ...([
                ['Email', i.email],
                ['Phone', i.phone],
                ['Website', i.website],
              ].filter(([, v]) => v) as [string, string][]),
            ]}
          />
        </Card>
        <MenuRow icon="eye" bg={c.green} title="Look inside" note="Classes, exams, homework, people and the rest" onPress={() => go('space', { id: i._id })} />
        {i.owner ? (
          <MenuRow
            icon="person"
            bg={c.blue}
            title={i.owner.account ? 'Its account' : i.owner.displayName}
            note={i.owner.email}
            onPress={() => go('adminUser', { id: i.owner!._id })}
          />
        ) : null}

        {i.can.suspend ? (
          <Button title="Suspend institution" icon="block" bg={c.coral} off={action.busy} onPress={() => setSuspending(true)} />
        ) : null}
        {i.can.restore ? <Button title="Restore institution" icon="check" bg={c.green} off={action.busy} onPress={() => setRestoring(true)} /> : null}
      </Body>

      <ReasonDialog
        open={suspending}
        title={`Suspend ${i.name}?`}
        text="Nobody new can join and nothing new is published until it is restored."
        yes="Suspend"
        busy={action.busy}
        error={action.error}
        onNo={() => setSuspending(false)}
        onYes={(reason) => void act(() => api.post(`/admin/institutions/${id}/suspend`, { reason }))}
      />
      <Confirm
        open={restoring}
        title={`Restore ${i.name}?`}
        yes="Restore"
        busy={action.busy}
        onNo={() => setRestoring(false)}
        onYes={() => void act(() => api.post(`/admin/institutions/${id}/restore`))}
      />
    </Screen>
  );
}
