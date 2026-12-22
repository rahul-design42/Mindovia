import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { day, Note, useAction, useFresh, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { FileRow, openLink, type StoredFile, youtubeId } from '@/ui/files';
import { back, Body, Button, Card, go, Header, IconButton, Row, Screen, T } from '@/ui/kit';
import { Player } from '@/ui/player';
import { c } from '@/ui/theme';

type Material = {
  _id: string;
  kind: 'note' | 'lecture';
  title: string;
  text: string;
  subject: string;
  url: string;
  file: StoredFile | null;
  class: { _id: string; name: string };
  by: string;
  createdAt: string;
  canRemove: boolean;
};

/** Design 37: one note or lecture from a class's library. Params: id. */
export default function LectureScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, viewing, reload } = useLoad<Material>(id ? `/materials/${id}` : null);
  useFresh(reload);
  const [removing, setRemoving] = useState(false);
  const { busy, error: problem, run } = useAction();
  const video = data?.kind === 'lecture' ? youtubeId(data.url) : '';
  const remove = async () => {
    const ok = await run(() => api.delete(`/materials/${id}`));
    setRemoving(false);
    if (ok) back();
  };
  return (
    <Screen>
      <Header
        title={data?.kind === 'lecture' ? 'Lecture' : 'Note'}
        subtitle={data ? [data.class.name, data.subject].filter(Boolean).join(' · ') : undefined}
        right={
          data ? (
            <Row gap={8}>
              {viewing ? null : <IconButton icon="share" label="Share" onPress={() => go('shareTo', { kind: 'material', id: data._id, title: data.title })} />}
              {data.canRemove ? <IconButton icon="trash" label="Remove" onPress={() => setRemoving(true)} /> : null}
            </Row>
          ) : undefined
        }
      />
      <Body>
        {!data ? (
          <Waiting error={id ? error : 'Open something from a library.'} retry={reload} />
        ) : (
          <>
            {video ? <Player video={video} /> : null}
            <T size={22} lh={28} w={800} heading>
              {data.title}
            </T>
            <T size={14} lh={18} w={600} color={c.soft}>
              {[data.by, day(data.createdAt)].filter(Boolean).join(' · ')}
            </T>
            {data.text ? (
              <Card lift={4}>
                <T size={16} lh={24} w={600}>
                  {data.text}
                </T>
              </Card>
            ) : null}
            {data.file ? <FileRow file={data.file} /> : null}
            {data.url ? (
              <Button
                title={video ? 'Open in YouTube' : data.kind === 'lecture' ? 'Play the video' : 'Open the link'}
                icon={data.kind === 'lecture' ? 'play' : 'globe'}
                height={46}
                onPress={() => openLink(data.url)}
              />
            ) : null}
            <Note bad text={problem} />
          </>
        )}
      </Body>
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
