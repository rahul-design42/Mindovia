import { useState } from 'react';
import { Platform, Pressable } from 'react-native';

import api from '@/services/api';
import { when } from '@/ui/chat';
import { Empty, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Body, Button, Card, Header, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

type ErrorReport = {
  _id: string;
  source: 'app' | 'server';
  message: string;
  stack: string;
  where: string;
  platform: string;
  version: string;
  count: number;
  people: number;
  firstAt: string;
  lastAt: string;
  status: 'open' | 'fixed';
};

/** What went wrong, in the app on people's devices and on the server. The same fault is one line, counted. */
export default function AdminErrorsScreen() {
  const [tab, setTab] = useState(0);
  const [open, setOpen] = useState('');
  const { data, error, reload } = useLoad<ErrorReport[]>(`/admin/errors?status=${tab ? 'fixed' : 'open'}`);
  const action = useAction();
  const act = (work: () => Promise<unknown>) =>
    action.run(async () => {
      await work();
      await reload();
    });
  return (
    <Screen size="page">
      <Header title="Error reports" />
      <Body>
        <Tabs items={['Open', 'Fixed']} onChange={setTab} />
        <Note bad text={action.error} />
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : data.length === 0 ? (
          <Empty
            icon="check"
            title={tab ? 'Nothing here' : 'No errors'}
            text={tab ? 'Errors you mark as fixed are kept here.' : 'Nothing has gone wrong lately.'}
          />
        ) : (
          <Grid min={440}>
            {data.map((e) => (
              <Card key={e._id} lift={4} gap={10}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open === e._id }}
                  onPress={() => setOpen(open === e._id ? '' : e._id)}
                >
                  <T size={16} lh={22} w={700} lines={open === e._id ? undefined : 3}>
                    {e.message}
                  </T>
                </Pressable>
                <Row gap={8} style={{ flexWrap: 'wrap' }}>
                  <Tag title={e.source === 'app' ? 'App' : 'Server'} bg={e.source === 'app' ? c.blue : c.purple} />
                  <Tag title={`${e.count} ${e.count === 1 ? 'time' : 'times'}`} bg={c.yellow} />
                  {e.people ? <Tag title={`${e.people} ${e.people === 1 ? 'person' : 'people'}`} bg={c.coral} /> : null}
                  {e.version ? <Tag title={`v${e.version}`} /> : null}
                </Row>
                <T size={13} lh={18} w={600} color={c.soft}>
                  {[e.where, e.platform, `last ${when(e.lastAt)}`].filter(Boolean).join(' · ')}
                </T>
                {open === e._id && e.stack ? (
                  <T size={12} lh={17} w={500} color={c.soft} style={{ fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) }}>
                    {e.stack}
                  </T>
                ) : null}
                <Row gap={8}>
                  <Button title="Delete" height={42} flex off={action.busy} onPress={() => act(() => api.delete(`/admin/errors/${e._id}`))} />
                  <Button
                    title={e.status === 'open' ? 'Mark fixed' : 'Open again'}
                    height={42}
                    flex
                    bg={e.status === 'open' ? c.green : c.white}
                    off={action.busy}
                    onPress={() => act(() => api.put(`/admin/errors/${e._id}`, { status: e.status === 'open' ? 'fixed' : 'open' }))}
                  />
                </Row>
              </Card>
            ))}
          </Grid>
        )}
      </Body>
    </Screen>
  );
}
