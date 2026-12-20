import { useLocalSearchParams } from 'expo-router';
import { createElement, useState } from 'react';
import { Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';

import api from '@/services/api';
import { day, Note, useAction, useFresh, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { FileRow, openLink, type StoredFile, youtubeId } from '@/ui/files';
import { back, Body, Button, Card, Header, IconButton, Screen, T } from '@/ui/kit';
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

/** A YouTube video inside the screen, 16 by 9. */
function Player({ video }: { video: string }) {
  const src = `https://www.youtube.com/embed/${video}?playsinline=1&rel=0`;
  return (
    <View style={{ aspectRatio: 16 / 9, borderRadius: 16, borderWidth: 2.5, borderColor: c.ink, overflow: 'hidden', backgroundColor: c.ink }}>
      {Platform.OS === 'web' ? (
        createElement('iframe', {
          src,
          allowFullScreen: true,
          allow: 'fullscreen; picture-in-picture',
          style: { border: 0, width: '100%', height: '100%' },
        })
      ) : (
        <WebView
          // YouTube refuses to play in a page that does not say where it is shown, so the player sits in a small page of ours.
          source={{
            baseUrl: 'https://mindovia.app',
            html: `<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#000"><iframe src="${src}" style="border:0;width:100vw;height:100vh" allow="fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body>`,
          }}
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled
          style={{ flex: 1, backgroundColor: c.ink }}
        />
      )}
    </View>
  );
}

/** Design 37: one note or lecture from a class's library. Params: id. */
export default function LectureScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<Material>(id ? `/materials/${id}` : null);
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
        right={data?.canRemove ? <IconButton icon="trash" label="Remove" onPress={() => setRemoving(true)} /> : undefined}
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
