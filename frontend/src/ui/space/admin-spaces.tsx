import { useEffect, useState } from 'react';

import { Facts, placeState } from '@/ui/admin';
import { TINTS, useLoad, Waiting } from '@/ui/data';
import { plural } from '@/ui/exams';
import { Card, Col, Field, go, Press, Row, T, Tabs, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';
import { Filters, Grid } from '@/ui/wide';

import { Heading, Quiet, type Space } from './shared';

/** Whether people can find it and ask to join, or need a code. */
export function PrivacyTag({ secret }: { secret: boolean }) {
  return <Tag title={secret ? 'Private' : 'Public'} bg={secret ? c.purple : c.green} style={{ alignSelf: 'center' }} />;
}

type Item = { _id: string; name: string; city: string; institutionType: string; status: string; logo: string; members: number; private: boolean };
const KINDS = ['institution', 'solo'];

/** For a platform admin: every institution, and every teacher who teaches on their own. Pressing one opens it, to look at. */
export function AdminSpaces() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text]);
  const { data, error, reload } = useLoad<{ total: number; institutions: Item[] }>(`/admin/institutions?kind=${KINDS[tab]}&q=${encodeURIComponent(q)}`);
  return (
    <>
      <Filters>
        <Tabs items={['Institutions', 'Self teaching']} onChange={setTab} />
        <Field icon="search" placeholder="Name or city" value={text} onChangeText={setText} autoCorrect={false} />
      </Filters>
      {!data ? <Waiting error={error} retry={reload} /> : null}
      {data?.institutions.length === 0 ? <Quiet text={q ? 'None match.' : 'None yet.'} /> : null}
      {data && data.total > data.institutions.length ? <Quiet text={`Newest ${data.institutions.length} of ${data.total}`} /> : null}
      <Grid min={340} gap={16}>
        {data?.institutions.map((m, i) => {
          const state = placeState(m.status);
          return (
            <Press key={m._id} label={`${m.name}, ${m.private ? 'private' : 'public'}`} onPress={() => go('space', { id: m._id })}>
              <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Avatar uri={m.logo} name={m.name} size={44} bg={TINTS[i % TINTS.length]} square />
                <Col flex gap={4}>
                  <T size={17} w={700} lines={1}>
                    {m.name}
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                    {[tab ? '' : m.institutionType, m.city, plural(m.members, 'member')].filter(Boolean).join(' · ')}
                  </T>
                  <Row gap={8} style={{ flexWrap: 'wrap' }}>
                    <PrivacyTag secret={m.private} />
                    {m.status === 'Active' ? null : <Tag title={state.tag} bg={state.bg} />}
                  </Row>
                </Col>
              </Card>
            </Press>
          );
        })}
      </Grid>
    </>
  );
}

type Roles = { permissions: { key: string; name: string }[]; teacher: { permissions: string[]; members: number }; roles: { _id: string; name: string; permissions: string[]; members: number }[] };

/** What the people who run a space find under its settings, for a platform admin to read. */
export function SpaceFacts({ space }: { space: Space }) {
  const { data } = useLoad<Roles>(`/institutions/${space._id}/roles`);
  const nameOf = (key: string) => data?.permissions.find((p) => p.key === key)?.name ?? key;
  const set = space.settings;
  const yes = (on: boolean) => (on ? 'Yes' : 'No');
  return (
    <>
      <Card lift={4} gap={10}>
        <Heading title="Settings" />
        <Facts
          items={[
            ['Student code', space.studentJoinCode ?? '–'],
            ['Teacher code', space.teacherJoinCode ?? '–'],
            ['Codes work', yes(space.joinCodeStatus !== 'Disabled')],
            ['Students are approved first', yes(set?.studentJoining !== 'Auto Approve')],
            ['Students see every class', yes(set?.showClasses !== false)],
            ['Under 18s may message in class', yes(set?.childChat !== false)],
          ]}
        />
      </Card>
      {data ? (
        <Card lift={4} gap={12}>
          <Heading title="Roles" />
          {[{ _id: 'teacher', name: 'Teacher', ...data.teacher }, ...data.roles].map((r) => (
            <Col key={r._id} gap={2}>
              <T size={16} w={700}>{`${r.name} · ${r.members}`}</T>
              <T size={14} lh={19} w={600} color={c.soft}>
                {r.permissions.map(nameOf).join(', ') || 'Nothing extra'}
              </T>
            </Col>
          ))}
        </Card>
      ) : null}
    </>
  );
}
