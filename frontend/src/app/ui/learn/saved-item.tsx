import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { day, Note, useAction, useFresh, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { back, Body, Button, Card, Footer, go, Header, IconButton, Row, Screen, T } from '@/ui/kit';
import { type Saved, Work } from '@/ui/saved';
import { SHARED } from '@/ui/share';
import { c } from '@/ui/theme';

/** One's own copy of homework, a note or a lecture. Params: id. */
export default function SavedItemScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<Saved>(id ? `/saved/${id}` : null);
  useFresh(reload);
  const [removing, setRemoving] = useState(false);
  const { busy, error: problem, run } = useAction();
  const remove = async () => {
    const ok = await run(() => api.delete(`/saved/${id}`));
    setRemoving(false);
    if (ok) back();
  };
  const finish = () =>
    run(async () => {
      await api.patch(`/saved/${id}`, { done: !data!.done });
      await reload();
    });
  return (
    <Screen>
      <Header
        title={data ? SHARED[data.kind].name : 'Saved'}
        subtitle={data?.subject || undefined}
        right={
          data ? (
            <Row gap={8}>
              <IconButton icon="share" label="Share" onPress={() => go('shareTo', { kind: 'saved', id: data._id, title: data.title })} />
              <IconButton icon="trash" label="Remove" onPress={() => setRemoving(true)} />
            </Row>
          ) : undefined
        }
      />
      <Body>
        {!data ? (
          <Waiting error={id ? error : 'Open something from Saved.'} retry={reload} />
        ) : (
          <>
            <Card bg={SHARED[data.kind].bg} lift={5} gap={6}>
              <T size={21} lh={27} w={800} heading>
                {data.title}
              </T>
              <T size={15} lh={20} w={700}>
                {`Saved ${day(data.createdAt)}`}
              </T>
            </Card>
            <Work {...data} />
            <Note bad text={problem} />
          </>
        )}
      </Body>
      {data?.kind === 'homework' ? (
        <Footer>
          <Button title={data.done ? 'Done' : 'Mark as done'} icon="check" bg={data.done ? c.green : c.yellow} flex off={busy} onPress={finish} />
        </Footer>
      ) : null}
      <Confirm
        open={removing}
        title={`Remove ${data?.title ?? 'this'}?`}
        yes={busy ? 'Removing…' : 'Remove'}
        bad
        busy={busy}
        onYes={remove}
        onNo={() => setRemoving(false)}
      />
    </Screen>
  );
}
