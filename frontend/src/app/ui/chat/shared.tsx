import { useLocalSearchParams } from 'expo-router';

import api from '@/services/api';
import { day, Note, useAction, useFresh, useLoad, Waiting } from '@/ui/data';
import { plural, swap } from '@/ui/exams';
import { type StoredFile } from '@/ui/files';
import { Body, Button, Card, Footer, Header, Row, Screen, T, Tag } from '@/ui/kit';
import type { ScreenKey } from '@/ui/routes';
import { Work } from '@/ui/saved';
import { SHARED, type SharedKind } from '@/ui/share';
import { c } from '@/ui/theme';

type Shared = {
  kind: SharedKind;
  title: string;
  line: string;
  by: string;
  at: string;
  sections: { title: string; questions: number }[];
  text: string;
  subject: string;
  url: string;
  file: StoredFile | null;
  /** Where the person's own copy, or the original, opens. */
  have: { screen: ScreenKey; id: string } | null;
  /** Mindoviaa took the exam down. */
  removed: boolean;
};

/** What a message shares: looked at, then added as one's own copy. Params: id (the message). */
export default function SharedScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<Shared>(id ? `/share/messages/${id}` : null);
  useFresh(reload);
  const { busy, error: problem, run } = useAction();
  const add = () =>
    run(async () => {
      const to = (await api.post(`/share/messages/${id}`)).data.data as { screen: ScreenKey; id: string };
      swap(to.screen, { id: to.id });
    });
  const look = data ? SHARED[data.kind] : null;
  return (
    <Screen>
      <Header title={look?.name ?? 'Shared'} subtitle={data ? `${data.by} · ${day(data.at)}` : undefined} />
      <Body>
        {!data || !look ? (
          <Waiting error={id ? error : 'Open this from a chat.'} retry={reload} />
        ) : (
          <>
            <Card bg={look.bg} lift={5} gap={8}>
              <T size={22} lh={28} w={800} heading>
                {data.title}
              </T>
              {data.line ? (
                <T size={15} lh={20} w={700}>
                  {data.line}
                </T>
              ) : null}
              {data.by ? (
                <Row>
                  <Tag title={`Shared by ${data.by}`} bg={c.white} />
                </Row>
              ) : null}
            </Card>
            {data.sections.length ? (
              <Card lift={4} gap={10}>
                {data.sections.map((s, i) => (
                  <Row key={i} gap={12}>
                    <T size={16} lh={22} w={700} lines={2} style={{ flex: 1 }}>
                      {s.title}
                    </T>
                    <T size={14} lh={22} w={600}>
                      {plural(s.questions, 'question')}
                    </T>
                  </Row>
                ))}
              </Card>
            ) : null}
            <Work kind={data.kind} text={data.text} url={data.url} file={data.file} />
            <Note bad text={data.removed ? 'Mindoviaa removed this exam' : problem} />
          </>
        )}
      </Body>
      {data && !data.removed && (data.have || data.kind === 'exam' || data.kind === 'paper') ? (
        <Footer>
          {data.have ? (
            <Button title="Open" dark arrow flex onPress={() => swap(data.have!.screen, { id: data.have!.id })} />
          ) : (
            <Button
              title={busy ? 'Adding…' : 'Add to My exams'}
              icon="plus"
              dark
              flex
              off={busy}
              onPress={add}
            />
          )}
        </Footer>
      ) : null}
    </Screen>
  );
}
