import { useState } from 'react';

import api from '@/services/api';
import { day, Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { Button, Card, Col, Field, go, Row, T, Tabs } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

import { can, Heading, PeopleGrid, Quiet, type Space } from './shared';

type Person = { _id: string; displayName: string; username: string; avatar?: string };
type Member = { _id: string; role: string; title: string; joinedAt: string; userId: Person };
type Request = {
  _id: string;
  role: string;
  createdAt: string;
  user: Person | null;
  /** consent: one of this institution's teachers asking to also teach at `elsewhere`. */
  kind: 'join' | 'consent';
  elsewhere?: string;
  /** The class a student asked for by using its code. */
  className: string;
  /** This institution already said yes; `waitingFor` still have to. */
  answered: boolean;
  waitingFor: string[];
};
/** With more people than this, a search box is shown. */
const MANY = 12;

/** Design 43: who is in the institution, in three tabs of cards that open the person, and (for those who answer them) who is asking to join. */
export function People({ space, onChange }: { space: Space; onChange: () => void }) {
  const answers = can(space).holds('requests') || !!space.viewing;
  const members = useLoad<Member[]>(`/institutions/${space._id}/members`);
  const requests = useLoad<Request[]>(answers ? `/institutions/${space._id}/requests` : null);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState(0);
  const { busy, error, run } = useAction();

  const answer = (r: Request, verb: 'approve' | 'reject') =>
    run(async () => {
      await api.post(`/institutions/${space._id}/requests/${r._id}/${verb}`);
      await Promise.all([requests.reload(), members.reload()]);
      onChange();
    });

  if (!members.data || (answers && !requests.data)) {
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
  const wanted = search.trim().toLowerCase();
  const fits = (m: Member) => !wanted || m.userId.displayName.toLowerCase().includes(wanted) || m.userId.username.toLowerCase().includes(wanted);
  const byName = (a: Member, b: Member) => a.userId.displayName.localeCompare(b.userId.displayName);
  // Three groups: students, plain teachers, and everyone with another role (the owner, and roles the institution made).
  const group = (m: Member) => (m.role === 'Student' ? 0 : m.title === 'Teacher' ? 1 : 2);
  const groups = [0, 1, 2].map((g) => members.data!.filter((m) => group(m) === g));
  const shown = groups[tab].filter(fits).sort((a, b) => Number(b.role === 'Owner') - Number(a.role === 'Owner') || byName(a, b));
  const cards = (list: Member[]) =>
    list.map((m) => ({ _id: m.userId._id, displayName: m.userId.displayName, avatar: m.userId.avatar, title: m.title }));
  const open = (user: string) => go('spaceMember', { id: space._id, user });

  return (
    <>
      <Note bad text={error} />
      {requests.data?.length ? <Heading title={`Requests ${requests.data.length}`} /> : null}
      <Grid min={400}>
        {requests.data?.map((r, i) => (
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
                    : `Wants to join as a ${r.role.toLowerCase()}${r.className ? `, in ${r.className}` : ''} · ${day(r.createdAt)}`}
                </T>
              </Col>
            </Row>
            {r.waitingFor.length ? (
              <T size={14} lh={19} w={600} color={c.soft}>
                {`${r.answered ? 'You approved. Waiting for' : 'Also needs a yes from'} ${r.waitingFor.join(', ')}`}
              </T>
            ) : null}
            {space.viewing ? null : <Row gap={10}>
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
            </Row>}
          </Card>
        ))}
      </Grid>
      <Tabs items={['Students', 'Teachers', 'Others'].map((name, g) => `${name} ${groups[g].length}`)} onChange={setTab} />
      {groups[tab].length > MANY ? (
        <Field icon="search" placeholder="Search people" value={search} onChangeText={setSearch} autoCapitalize="none" />
      ) : null}
      {shown.length ? <PeopleGrid people={cards(shown)} onOpen={open} /> : <Quiet text={wanted ? 'Nobody matches.' : 'Nobody here yet.'} />}
    </>
  );
}
