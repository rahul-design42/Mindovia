import { View } from 'react-native';

import { when } from '@/ui/chat';
import { Empty, useLoad, Waiting } from '@/ui/data';
import { Body, Header, Screen, T } from '@/ui/kit';
import { c } from '@/ui/theme';

type Line = { _id: string; who: string; text: string; at: string };

/** What platform admins have done, newest first: a record nobody edits. */
export default function AdminActivityScreen() {
  const { data, error, reload } = useLoad<Line[]>('/admin/activity');
  return (
    <Screen>
      <Header title="Activity" />
      <Body gap={0}>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : data.length === 0 ? (
          <Empty icon="clock" title="Nothing yet" text="What admins do is written here." />
        ) : (
          data.map((a, i) => (
            <View key={a._id} style={{ paddingVertical: 12, borderTopWidth: i ? 2 : 0, borderColor: c.line }}>
              <T size={16} lh={22} w={700}>
                {a.text}
              </T>
              <T size={13} lh={18} w={600} color={c.soft}>
                {a.who} · {when(a.at)}
              </T>
            </View>
          ))
        )}
      </Body>
    </Screen>
  );
}
