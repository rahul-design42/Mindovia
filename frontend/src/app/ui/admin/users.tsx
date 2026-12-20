import { useEffect, useState } from 'react';

import { type AdminUser, roleName, userState } from '@/ui/admin';
import { day, TINTS, useLoad, Waiting } from '@/ui/data';
import { Body, Col, Field, go, Header, Press, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';
import { Filters, Grid } from '@/ui/wide';

/** What each tab asks the server for. */
const TABS: [string, string][] = [
  ['All', ''],
  ['Students', 'role=Student'],
  ['Teachers', 'role=Teacher'],
  ['Institutions', `role=${encodeURIComponent('Institution Admin')}`],
  ['Admins', `role=${encodeURIComponent('Platform Admin')}`],
  ['Suspended', 'state=suspended'],
];

/** Design 55: every account, searched and filtered. Pressing one opens it. */
export default function AdminUsersScreen() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text]);
  const { data, error, reload } = useLoad<{ total: number; users: AdminUser[] }>(`/admin/users?q=${encodeURIComponent(q)}&${TABS[tab][1]}`);
  return (
    <Screen size="page">
      <Header
        title="Users"
        subtitle={data ? `${data.total} found${data.total > data.users.length ? ` · newest ${data.users.length} shown` : ''}` : undefined}
      />
      <Body>
        <Filters>
          <Field icon="search" placeholder="Name, username or email" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} />
          <Tabs items={TABS.map((t) => t[0])} onChange={setTab} scroll />
        </Filters>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : data.users.length === 0 ? (
          <T w={600} color={c.soft}>
            No one matches.
          </T>
        ) : (
          <Grid min={340} gap={18}>
            {data.users.map((u, i) => {
              const st = userState(u);
              return (
                <Press key={u._id} gap={10} label={u.displayName} onPress={() => go('adminUser', { id: u._id })}>
                  <Row gap={12}>
                    <Avatar uri={u.avatar} name={u.displayName} size={44} bg={TINTS[i % TINTS.length]} square={u.globalRole === 'Institution Admin'} />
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
                    <Tag title={roleName(u.globalRole)} bg={c.blue} />
                    <Tag title={st.tag} bg={st.bg} />
                    <Tag title={`Joined ${day(u.createdAt)}`} />
                  </Row>
                </Press>
              );
            })}
          </Grid>
        )}
      </Body>
    </Screen>
  );
}
