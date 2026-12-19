import { useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { day, Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { Button, Card, Col, Link, Press, Row, T, Tabs, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

import { can, Quiet, type Space } from './shared';

type Person = { _id: string; displayName: string; username: string; avatar?: string };
type Member = { _id: string; role: string; joinedAt: string; userId: Person };
type Request = {
  _id: string;
  role: string;
  createdAt: string;
  user: Person | null;
  /** consent: one of this institution's teachers asking to also teach at `elsewhere`. */
  kind: 'join' | 'consent';
  elsewhere?: string;
  /** This institution already said yes; `waitingFor` still have to. */
  answered: boolean;
  waitingFor: string[];
};

/** Design 43: who is in the institution, and (for admins) who is asking to join. */
export function People({ space, onChange }: { space: Space; onChange: () => void }) {
  const { user } = useAuth();
  const { admin, owner } = can(space);
  const members = useLoad<Member[]>(`/institutions/${space._id}/members`);
  const requests = useLoad<Request[]>(admin ? `/institutions/${space._id}/requests` : null);
  const [tab, setTab] = useState(0);
  const [openId, setOpenId] = useState('');
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();

  const act = (work: () => Promise<unknown>) =>
    run(async () => {
      await work();
      setOpenId('');
      setSure(false);
      await Promise.all([requests.reload(), members.reload()]);
      onChange();
    });
  const answer = (r: Request, verb: 'approve' | 'reject') => act(() => api.post(`/institutions/${space._id}/requests/${r._id}/${verb}`));

  if (!members.data || (admin && !requests.data)) {
    return (
      <Waiting
        error={members.error ?? requests.error}
        retry={() => {
          void members.reload();
          void requests.reload();
        }}
      />
    );
  }
  const staff = members.data.filter((m) => m.role !== 'Student');
  const students = members.data.filter((m) => m.role === 'Student');
  const names = [...(admin ? [`Requests ${requests.data?.length ?? 0}`] : []), `Teachers ${staff.length}`, `Students ${students.length}`];
  const group = tab - (admin ? 1 : 0);
  const shown = group === 0 ? staff : group === 1 ? students : null;
  // Admins remove students and teachers; only the owner removes admins or changes who is one.
  const mayRemove = (m: Member) => admin && m.role !== 'Owner' && m.userId._id !== user?._id && (owner || m.role !== 'Institution Admin');
  const mayPromote = (m: Member) => owner && (m.role === 'Teacher' || m.role === 'Institution Admin');

  return (
    <>
      <Tabs items={names} onChange={setTab} />
      <Note bad text={error} />
      {shown?.length === 0 ? <Quiet text={group === 0 ? 'No teachers yet.' : 'No students yet.'} /> : null}
      {shown?.map((m, i) => {
        const tools = mayRemove(m) || mayPromote(m);
        const open = openId === m._id;
        return (
          <Col key={m._id} gap={10}>
            <Press
              row
              gap={12}
              disabled={!tools}
              onPress={() => {
                setOpenId(open ? '' : m._id);
                setSure(false);
              }}
            >
              <Avatar uri={m.userId.avatar} name={m.userId.displayName} size={44} bg={TINTS[i % TINTS.length]} />
              <Col flex>
                <T size={17} w={700} lines={1}>
                  {m.userId.displayName}
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  {`@${m.userId.username} · joined ${day(m.joinedAt)}`}
                </T>
              </Col>
              {m.role === 'Owner' || m.role === 'Institution Admin' ? <Tag title={m.role === 'Owner' ? 'Owner' : 'Admin'} bg={c.yellow} /> : null}
            </Press>
            {open ? (
              <Row gap={18} style={{ paddingLeft: 56, flexWrap: 'wrap' }}>
                {mayPromote(m) ? (
                  <Link
                    title={m.role === 'Teacher' ? 'Make admin' : 'Make teacher only'}
                    onPress={() =>
                      busy
                        ? undefined
                        : act(() =>
                            api.patch(`/institutions/${space._id}/members/${m.userId._id}/role`, {
                              role: m.role === 'Teacher' ? 'Institution Admin' : 'Teacher',
                            }),
                          )
                    }
                  />
                ) : null}
                {mayRemove(m) ? (
                  <Link
                    title={sure ? 'Tap again to remove' : 'Remove'}
                    onPress={() =>
                      busy ? undefined : sure ? act(() => api.delete(`/institutions/${space._id}/members/${m.userId._id}`)) : setSure(true)
                    }
                  />
                ) : null}
              </Row>
            ) : null}
          </Col>
        );
      })}
      {shown ? null : requests.data?.length === 0 ? <Quiet text="No one is waiting." /> : null}
      {shown
        ? null
        : requests.data?.map((r, i) => (
            <Card key={r._id} pad={[12, 14]} lift={4} gap={10}>
              <Row gap={12}>
                <Avatar uri={r.user?.avatar} name={r.user?.displayName ?? '?'} size={44} bg={TINTS[i % TINTS.length]} />
                <Col flex>
                  <T size={17} w={700} lines={1}>
                    {r.user?.displayName ?? 'Deleted account'}
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft} lines={2}>
                    {r.kind === 'consent'
                      ? `Teaches here · asked to also teach at ${r.elsewhere}`
                      : `Wants to join as a ${r.role.toLowerCase()} · ${day(r.createdAt)}`}
                  </T>
                </Col>
              </Row>
              {r.waitingFor.length ? (
                <T size={14} lh={19} w={600} color={c.soft}>
                  {`${r.answered ? 'You approved. Waiting for' : 'Also needs a yes from'} ${r.waitingFor.join(', ')}`}
                </T>
              ) : null}
              <Row gap={10}>
                <Button title="Decline" height={42} flex off={busy} onPress={() => answer(r, 'reject')} />
                {r.answered ? null : (
                  <Button
                    title={r.kind === 'consent' ? 'Allow' : 'Approve'}
                    icon="check"
                    bg={c.green}
                    height={42}
                    flex
                    off={busy || !r.user}
                    onPress={() => answer(r, 'approve')}
                  />
                )}
              </Row>
            </Card>
          ))}
    </>
  );
}
