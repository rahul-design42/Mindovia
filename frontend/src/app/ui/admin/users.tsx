import { useEffect, useState } from 'react';

import { type AdminUser, roleName, userState } from '@/ui/admin';
import { day, useLoad, Waiting } from '@/ui/data';
import { Icon } from '@/ui/icons';
import { type BarItem, Body, Card, Col, Field, go, Header, Press, Row, Screen, T, TabBar, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

/** The kinds of account: what each tab asks the server for, and its colour, which its accounts have too. */
const TABS: (BarItem & { ask: string })[] = [
  { title: 'Students', icon: 'grad', bg: c.blue, ask: 'role=Student' },
  { title: 'Teachers', icon: 'person', bg: c.purple, ask: 'role=Teacher' },
  { title: 'Institutions', icon: 'building', bg: c.yellow, ask: `role=${encodeURIComponent('Institution Admin')}` },
  { title: 'Admins', icon: 'key', bg: c.green, ask: `role=${encodeURIComponent('Platform Admin')}` },
  { title: 'Suspended', icon: 'block', bg: c.coral, ask: 'state=suspended' },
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
  const { data, error, reload } = useLoad<{ total: number; users: AdminUser[] }>(`/admin/users?q=${encodeURIComponent(q)}&${TABS[tab].ask}`);
  return (
    <Screen size="page">
      <Header
        title="Users"
        subtitle={data ? `${data.total} found${data.total > data.users.length ? ` · newest ${data.users.length} shown` : ''}` : undefined}
      />
      <TabBar items={TABS} at={tab} onChange={setTab} />
      <Body>
        <Field icon="search" placeholder="Name, username or email" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} />
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : data.users.length === 0 ? (
          <T w={600} color={c.soft}>
            No one matches.
          </T>
        ) : (
          <Grid min={340} gap={14}>
            {data.users.map((u) => {
              const st = userState(u);
              return (
                <Press key={u._id} label={u.displayName} onPress={() => go('adminUser', { id: u._id })}>
                  <Card lift={4} pad={0} style={{ overflow: 'hidden' }}>
                    <Row gap={12} style={{ paddingVertical: 14, paddingHorizontal: 16 }}>
                      <Avatar uri={u.avatar} name={u.displayName} size={46} bg={TABS[tab].bg} square={u.globalRole === 'Institution Admin'} />
                      <Col flex>
                        <T size={17} w={700} lines={1}>
                          {u.displayName}
                        </T>
                        <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                          {u.email}
                        </T>
                      </Col>
                      <Icon name="chevron" size={20} stroke={2.5} />
                    </Row>
                    <Row gap={10} style={{ borderTopWidth: 2.5, borderColor: c.ink, backgroundColor: TABS[tab].bg, paddingVertical: 8, paddingHorizontal: 16, justifyContent: 'space-between' }}>
                      <T size={14} lh={18} w={700} lines={1} style={{ flexShrink: 1 }}>
                        {/* The tab says what kind of account it is, except among the suspended. */}
                        {[TABS[tab].title === 'Suspended' ? roleName(u.globalRole) : '', `Joined ${day(u.createdAt)}`].filter(Boolean).join(' · ')}
                      </T>
                      <Tag title={st.tag} bg={st.bg === TABS[tab].bg ? c.white : st.bg} />
                    </Row>
                  </Card>
                </Press>
              );
            })}
          </Grid>
        )}
      </Body>
    </Screen>
  );
}
