import { useEffect, useState } from 'react';

import { placeState } from '@/ui/admin';
import { day, useLoad, Waiting } from '@/ui/data';
import { Body, Col, Field, go, Header, Press, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';
import { Filters, Grid } from '@/ui/wide';

type Item = { _id: string; name: string; institutionType: string; city: string; status: string; logo: string; createdAt: string; members: number };
const TABS: [string, string][] = [
  ['All', ''],
  ['Open', 'Active'],
  ['Waiting', 'Pending Approval'],
  ['Suspended', 'Suspended'],
  ['Not approved', 'Rejected'],
];

/** Every institution on the platform, searched and filtered. Pressing one opens it. */
export default function AdminInstitutionsScreen() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text]);
  const { data, error, reload } = useLoad<{ total: number; institutions: Item[] }>(
    `/admin/institutions?q=${encodeURIComponent(q)}&status=${encodeURIComponent(TABS[tab][1])}`,
  );
  return (
    <Screen size="page">
      <Header
        title="Institutions"
        subtitle={
          data ? `${data.total} found${data.total > data.institutions.length ? ` · newest ${data.institutions.length} shown` : ''}` : undefined
        }
      />
      <Body>
        <Filters>
          <Field icon="search" placeholder="Name or city" value={text} onChangeText={setText} autoCorrect={false} />
          <Tabs items={TABS.map((t) => t[0])} onChange={setTab} scroll />
        </Filters>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : data.institutions.length === 0 ? (
          <T w={600} color={c.soft}>
            None match.
          </T>
        ) : (
          <Grid min={340} gap={18}>
            {data.institutions.map((i) => {
              const st = placeState(i.status);
              return (
                <Press key={i._id} gap={10} label={i.name} onPress={() => go('adminInstitution', { id: i._id })}>
                  <Row gap={12}>
                    <Avatar uri={i.logo} name={i.name} size={44} bg={c.yellow} square />
                    <Col flex>
                      <T size={17} w={700} lines={1}>
                        {i.name}
                      </T>
                      <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                        {[i.institutionType, i.city].filter(Boolean).join(' · ')}
                      </T>
                    </Col>
                  </Row>
                  <Row gap={8} style={{ flexWrap: 'wrap' }}>
                    <Tag title={st.tag} bg={st.bg} />
                    <Tag title={`${i.members} ${i.members === 1 ? 'member' : 'members'}`} bg={c.blue} />
                    <Tag title={`Since ${day(i.createdAt)}`} />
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
