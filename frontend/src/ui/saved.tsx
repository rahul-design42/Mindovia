import { FileRow, openLink, type StoredFile, youtubeId } from './files';
import { Button, Card, T } from './kit';
import { Player } from './player';
import type { SharedKind } from './share';

export type Saved = {
  _id: string;
  kind: 'homework' | 'note' | 'lecture';
  title: string;
  text: string;
  subject: string;
  url: string;
  file: StoredFile | null;
  done: boolean;
  createdAt: string;
};

/** What homework, a note or a lecture holds: its video, words, file and link. */
export function Work({ kind, text, url, file }: { kind: SharedKind; text: string; url: string; file: StoredFile | null }) {
  const video = kind === 'lecture' ? youtubeId(url) : '';
  return (
    <>
      {video ? <Player video={video} /> : null}
      {text ? (
        <Card lift={4}>
          <T size={16} lh={24} w={600}>
            {text}
          </T>
        </Card>
      ) : null}
      {file ? <FileRow file={file} /> : null}
      {url ? (
        <Button
          title={video ? 'Open in YouTube' : kind === 'lecture' ? 'Play the video' : 'Open the link'}
          icon={kind === 'lecture' ? 'play' : 'globe'}
          height={46}
          onPress={() => openLink(url)}
        />
      ) : null}
    </>
  );
}
