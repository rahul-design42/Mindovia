import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { type AdminUser, Facts, placeState, roleName, userState } from '@/ui/admin';
import { when } from '@/ui/chat';
import { day, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm, ReasonDialog } from '@/ui/dialog';
import { Body, Button, Card, Col, go, Header, MenuRow, Row, Screen, T, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

type Detail = AdminUser & {
  institution: { _id: string; name: string; status: string } | null;
  memberships: { _id: string; name: string; role: string }[];
  counts: { exams: number; attempts: number; reports: number; devices: number };
  can: { suspend: boolean; restore: boolean; signOut: boolean; makeAdmin: boolean; removeAdmin: boolean };
};
type Asking = null | 'restore' | 'signOut' | 'makeAdmin' | 'removeAdmin';

/** One account, as a platform admin sees it: who it is, where it belongs, and what can be done about it. */
export default function AdminUserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: u, error, reload } = useLoad<Detail>(`/admin/users/${id}`);
  const [suspending, setSuspending] = useState(false);
  const [asking, setAsking] = useState<Asking>(null);
  const action = useAction();
  const act = async (work: () => Promise<unknown>) => {
    const done = await action.run(async () => {
      await work();
      await reload();
    });
    if (done) {
      setSuspending(false);
      setAsking(null);
    }
  };
  if (!u) {
    return (
      <Screen>
        <Header title="Account" />
        <Body>
          <Waiting error={error} retry={reload} />
        </Body>
      </Screen>
    );
  }
  const st = userState(u);
  const account = u.globalRole === 'Institution Admin';
  const questions: Record<Exclude<Asking, null>, { title: string; text?: string; yes: string; bad?: boolean; work: () => Promise<unknown> }> = {
    restore: {
      title: `Restore ${u.displayName}?`,
      text: 'They will be able to sign in again.',
      yes: 'Restore',
      work: () => api.post(`/admin/users/${id}/restore`),
    },
    signOut: {
      title: `Sign ${u.displayName} out?`,
      text: 'Every device is signed out. They can sign in again.',
      yes: 'Sign out',
      bad: true,
      work: () => api.post(`/admin/users/${id}/sign-out`),
    },
    makeAdmin: {
      title: `Add ${u.displayName} to the admin team?`,
      text: 'They will be able to do everything you can.',
      yes: 'Add',
      work: () => api.put(`/admin/users/${id}/admin`, { on: true }),
    },
    removeAdmin: {
      title: `Remove ${u.displayName} from the admin team?`,
      yes: 'Remove',
      bad: true,
      work: () => api.put(`/admin/users/${id}/admin`, { on: false }),
    },
  };
  const q = asking ? questions[asking] : null;

  return (
    <Screen>
      <Header title="Account" />
      <Body gap={14}>
        <Note bad text={action.error} />
        <Card bg={account ? c.green : c.blue} lift={5} pad={[18, 16]} gap={10} style={{ alignItems: 'center' }}>
          <Avatar uri={u.avatar} name={u.displayName} size={84} bg={c.white} square={account} />
          <Col gap={2} style={{ alignItems: 'center' }}>
            <T size={23} lh={29} w={800} heading center>
              {u.displayName}
            </T>
            <T size={15} lh={20} w={600} center>
              @{u.username}
            </T>
            <T size={15} lh={20} w={600} center>
              {u.email}
            </T>
          </Col>
          <Row gap={8} style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
            <Tag title={roleName(u.globalRole)} />
            <Tag title={st.tag} bg={st.bg} />
          </Row>
        </Card>
        {u.suspended ? <Note bad text={`Suspended: ${u.suspendReason}`} /> : null}

        <Card lift={4} pad={[14, 16]}>
          <Facts
            items={[
              ['Joined', day(u.createdAt)],
              ['Last seen', u.lastSeen ? when(u.lastSeen) : 'Never'],
              ['Signed-in devices', u.counts.devices],
              ...(account
                ? []
                : ([
                    ['Exams made', u.counts.exams],
                    ['Exams taken', u.counts.attempts],
                  ] as [string, number][])),
              ['Times reported', u.counts.reports],
            ]}
          />
        </Card>

        {u.institution ? (
          <MenuRow
            icon="building"
            bg={c.purple}
            title={u.institution.name}
            note={placeState(u.institution.status).tag}
            onPress={() => go('adminInstitution', { id: u.institution!._id })}
          />
        ) : null}
        {u.memberships.length && !account ? (
          <Card lift={4} gap={12}>
            <T size={18} lh={23} w={800} heading>
              Institutions
            </T>
            {u.memberships.map((m) => (
              <MenuRow key={m._id} icon="building" bg={c.purple} title={m.name} note={m.role} onPress={() => go('adminInstitution', { id: m._id })} />
            ))}
          </Card>
        ) : null}

        <Col gap={10}>
          {u.can.suspend ? <Button title="Suspend account" icon="block" bg={c.coral} off={action.busy} onPress={() => setSuspending(true)} /> : null}
          {u.can.restore ? <Button title="Restore account" icon="check" bg={c.green} off={action.busy} onPress={() => setAsking('restore')} /> : null}
          {u.can.signOut ? <Button title="Sign out of every device" icon="exit" off={action.busy} onPress={() => setAsking('signOut')} /> : null}
          {u.can.makeAdmin ? <Button title="Add to the admin team" icon="shield" off={action.busy} onPress={() => setAsking('makeAdmin')} /> : null}
          {u.can.removeAdmin ? (
            <Button title="Remove from the admin team" icon="shield" off={action.busy} onPress={() => setAsking('removeAdmin')} />
          ) : null}
        </Col>
      </Body>

      <ReasonDialog
        open={suspending}
        title={`Suspend ${u.displayName}?`}
        text="They are signed out everywhere and cannot sign in until restored."
        yes="Suspend"
        busy={action.busy}
        error={action.error}
        onNo={() => setSuspending(false)}
        onYes={(reason) => void act(() => api.post(`/admin/users/${id}/suspend`, { reason }))}
      />
      <Confirm
        open={!!q}
        title={q?.title ?? ''}
        text={q?.text}
        yes={q?.yes}
        bad={q?.bad}
        busy={action.busy}
        onNo={() => setAsking(null)}
        onYes={() => (q ? void act(q.work) : undefined)}
      />
    </Screen>
  );
}
