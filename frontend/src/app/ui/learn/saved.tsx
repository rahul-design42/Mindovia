import { useState } from 'react';

import { day, Empty, useLoad, Waiting } from '@/ui/data';
import { Icon } from '@/ui/icons';
import { Body, Card, Col, go, Header, Press, Row, Screen, T, Tabs, Tag, Tile } from '@/ui/kit';
import type { Saved } from '@/ui/saved';
import { SHARED } from '@/ui/share';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

/** Homework, notes and lectures added from chats. */
export default function SavedScreen() {
  const { data, error, reload } = useLoad<Saved[]>('/saved');
  const [tab, setTab] = useState(0);
  const shown = (data ?? []).filter((x) => (x.kind === 'homework') === (tab === 0));
  return (
    <Screen size="page">
      <Header title="Saved" />
      <Body>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : !data.length ? (
          <Empty icon="download" title="Nothing saved yet" text="What people share with you in chats can be saved here." action="Messages" onPress={() => go('inbox')} />
        ) : (
          <>
            <Tabs items={['Homework', 'Notes and lectures']} onChange={setTab} />
            {shown.length ? null : (
              <T w={600} color={c.soft}>
                Nothing here yet.
              </T>
            )}
            <Grid min={340} gap={14}>
              {shown.map((x) => (
                <Press key={x._id} label={x.title} onPress={() => go('savedItem', { id: x._id })}>
                  <Card lift={4}>
                    <Row gap={12}>
                      <Tile size={46} bg={SHARED[x.kind].bg}>
                        <Icon name={SHARED[x.kind].icon} />
                      </Tile>
                      <Col flex style={{ minWidth: 0 }}>
                        <T size={17} w={700} lines={2}>
                          {x.title}
                        </T>
                        <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                          {[x.subject, day(x.createdAt)].filter(Boolean).join(' · ')}
                        </T>
                      </Col>
                      {x.done ? <Tag title="Done" bg={c.green} /> : null}
                    </Row>
                  </Card>
                </Press>
              ))}
            </Grid>
          </>
        )}
      </Body>
    </Screen>
  );
}
