import { useEffect, useState } from 'react';

import { day, TINTS, useLoad, Waiting } from '@/ui/data';
import { Body, Card, Col, Field, Header, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

type User = {
  _id: string;
  displayName: string;
  avatar?: string;
  email: string;
  globalRole: string;
  emailVerified: boolean;
  deletionStatus: string;
  createdAt: string;
};
const ROLES = ['', 'Student', 'Teacher', 'Institution Admin', 'Platform Admin'];
const status = (u: User) =>
  u.deletionStatus !== 'Active'
    ? { tag: 'Being deleted', bg: c.coral }
    : u.emailVerified
      ? { tag: 'Active', bg: c.green }
      : { tag: 'Unverified', bg: c.yellow };

/** Design 55: Users */
export default function AdminUsersScreen() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [role, setRole] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text]);
  const path = `/users/admin/all?q=${encodeURIComponent(q)}&role=${encodeURIComponent(ROLES[role])}`;
  const { data, error, reload } = useLoad<{ total: number; users: User[] }>(path);
  return (
    <Screen>
      <Header
        title="Users"
        subtitle={data ? `${data.total} found${data.total > data.users.length ? ` · newest ${data.users.length} shown` : ''}` : undefined}
      />
      <Body>
        <Field icon="search" placeholder="Name, username or email" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} />
        <Tabs items={['All', 'Student', 'Teacher', 'Institution', 'Admin']} onChange={setRole} />
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : data.users.length === 0 ? (
          <T w={600} color={c.soft}>
            No one matches.
          </T>
        ) : (
          data.users.map((u, i) => {
            const st = status(u);
            return (
              <Card key={u._id} lift={4} gap={10}>
                <Row gap={12}>
                  <Avatar uri={u.avatar} name={u.displayName} size={44} bg={TINTS[i % TINTS.length]} />
                  <Col flex>
                    <T size={17} w={700} lines={1}>
                      {u.displayName}
                    </T>
                    <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                      {u.email}
                    </T>
                  </Col>
                </Row>
                <Row gap={8} style={{ flexWrap: 'wrap' }}>
                  <Tag title={u.globalRole} bg={c.blue} />
                  <Tag title={st.tag} bg={st.bg} />
                  <Tag title={`Joined ${day(u.createdAt)}`} />
                </Row>
              </Card>
            );
          })
        )}
      </Body>
    </Screen>
  );
}
