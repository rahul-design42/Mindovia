import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import { Empty, isAdmin, type Membership, useLoad, Waiting } from '@/ui/data';
import { Body, BottomNav, go, Header, IconButton, Screen, Tabs, TopBar } from '@/ui/kit';
import { Calendar } from '@/ui/space/calendar';
import { Classes } from '@/ui/space/classes';
import { Exams } from '@/ui/space/exams';
import { Notices } from '@/ui/space/notices';
import { Overview } from '@/ui/space/overview';
import { People } from '@/ui/space/people';
import { can, type Space } from '@/ui/space/shared';

const TABS = ['Overview', 'Classes', 'Exams', 'Notices', 'Calendar', 'People'] as const;

/**
 * Design 34: an institution. One page, with a tab for each thing that happens in it.
 * A student or teacher opens it from Learn (param id). An institution account has it as its second main tab (no id).
 */
export default function SpaceScreen() {
  const params = useLocalSearchParams<{ id?: string; tab?: string }>();
  const { user } = useAuth();
  const asTab = !params.id && user?.globalRole === 'Institution Admin';
  const own = useLoad<Membership[]>(asTab ? '/institutions/memberships' : null);
  const id = params.id ?? own.data?.find((m) => m.state === 'member' && isAdmin(m.role))?.institution._id;
  const { data, error, reload } = useLoad<Space>(id ? `/learning/space/${id}` : null);
  const [tab, setTab] = useState(() => Math.max(0, TABS.indexOf((params.tab ?? '') as (typeof TABS)[number])));

  const kind = data ? [data.institutionType, data.city].filter(Boolean).join(' · ') : undefined;
  const gear =
    data && can(data).admin ? (
      <IconButton icon="gear" label="Institution settings" onPress={() => go('spaceSettings', { id: data._id })} />
    ) : undefined;
  const missing = asTab && own.data && !id;
  return (
    <Screen>
      {asTab ? (
        <TopBar eyebrow={kind ?? 'Your institution'} title={data?.name ?? 'Institution'} right={gear} />
      ) : (
        <Header title={data?.name ?? 'Institution'} subtitle={kind} right={gear} />
      )}
      {data ? <Tabs scroll items={[...TABS]} initial={tab} onChange={setTab} /> : null}
      <Body top={data ? 10 : undefined}>
        {missing ? (
          <Empty icon="building" title="No institution yet" text="This account has no institution. Set one up from Home." />
        ) : !data ? (
          <Waiting
            error={own.error ?? (id || asTab ? error : 'Open an institution from the Learn tab.')}
            retry={() => {
              void own.reload();
              void reload();
            }}
          />
        ) : tab === 0 ? (
          <Overview space={data} />
        ) : tab === 1 ? (
          <Classes space={data} />
        ) : tab === 2 ? (
          <Exams space={data} />
        ) : tab === 3 ? (
          <Notices space={data} />
        ) : tab === 4 ? (
          <Calendar space={data} />
        ) : (
          <People space={data} onChange={reload} />
        )}
      </Body>
      {asTab ? <BottomNav active="Learn" /> : null}
    </Screen>
  );
}
