import { useState } from 'react';
import { Pressable } from 'react-native';

import api from '@/services/api';
import { Empty, Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { mark, minutes, plural, when } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Field, go, Header, IconButton, Row, Screen, T, Tabs, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Filters, Grid, RightClick, useWide } from '@/ui/wide';

type Mine = {
  _id: string;
  title: string;
  status: 'draft' | 'published';
  questions: number;
  marks: number;
  durationMinutes: number;
  shared: boolean;
  /** Taken down by a platform admin. */
  removed?: boolean;
  /** A past paper this person added. `answers` says whether it has an official key. */
  library?: boolean;
  answers?: string;
  attempts: number;
  best: number | null;
  latest: number | null;
  inProgress: string | null;
  startAt?: string | null;
  state?: 'open' | 'upcoming' | 'closed';
};

/** Design 14: My exams */
export default function MyExamsScreen() {
  const { data, error, reload } = useLoad<Mine[]>('/exams/mine');
  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState('');
  const [doomed, setDoomed] = useState<Mine | null>(null);
  const { busy, error: problem, run } = useAction();
  const remove = () =>
    run(async () => {
      try {
        await api.delete(`/exams/${doomed!._id}`);
      } finally {
        setDoomed(null);
        await reload();
      }
    });
  const published = data?.filter((e) => e.status === 'published' && !e.library) ?? [];
  const past = data?.filter((e) => e.library) ?? [];
  const drafts = data?.filter((e) => e.status === 'draft') ?? [];
  const shown = [published, drafts, past][tab].filter((e) => e.title.toLowerCase().includes(search.trim().toLowerCase()));
  const open = (e: Mine) => {
    if (e.status === 'draft') go('editExam', { id: e._id });
    else if (e.inProgress) go('attempt', { id: e.inProgress });
    else go('instructions', { id: e._id });
  };
  return (
    <Screen size="page">
      <Header title="My exams" right={<IconButton icon="plus" label="Create exam" bg={c.yellow} onPress={() => go('createExam')} />} />
      <Body>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : data.length === 0 ? (
          <Empty
            icon="file"
            title="No exams yet"
            text="Make your first exam and practise it as often as you like."
            action="Create exam"
            onPress={() => go('createExam')}
          />
        ) : (
          <>
            <Filters>
              <Field icon="search" placeholder="Search your exams" value={search} onChangeText={setSearch} autoCapitalize="none" />
              <Tabs items={[`Published ${published.length}`, `Drafts ${drafts.length}`, `Past papers ${past.length}`]} onChange={setTab} />
            </Filters>
            <Note bad text={problem} />
            {shown.length === 0 ? (
              <T size={15} lh={21} w={600} color={c.soft}>
                {search.trim() ? 'Nothing matches.' : ['Nothing published yet.', 'No drafts.', 'None added yet.'][tab]}
              </T>
            ) : null}
            {tab === 2 ? <Button title="Add past papers" icon="plus" height={46} onPress={() => go('library')} style={{ alignSelf: 'flex-start' }} /> : null}
            <Grid min={430}>
              {shown.map((e, i) => (
                <ExamCard key={e._id} exam={e} tint={TINTS[i % TINTS.length]} onOpen={() => open(e)} onHold={() => setDoomed(e)} />
              ))}
            </Grid>
          </>
        )}
      </Body>
      <Confirm
        open={!!doomed}
        title={doomed?.library ? 'Remove this paper?' : 'Delete this exam?'}
        text={doomed ? `${doomed.title}${doomed.status === 'published' ? '. Its attempts and results go with it.' : ''}` : ''}
        yes={doomed?.library ? (busy ? 'Removing…' : 'Remove') : busy ? 'Deleting…' : 'Delete'}
        bad
        busy={busy}
        onYes={remove}
        onNo={() => setDoomed(null)}
      />
    </Screen>
  );
}

/** One exam with everything worth knowing about it: size, state, and how its owner has done on it. */
function ExamCard({ exam: e, tint, onOpen, onHold }: { exam: Mine; tint: string; onOpen: () => void; onHold: () => void }) {
  const wide = useWide();
  const draft = e.status === 'draft';
  const upcoming = e.state === 'upcoming';
  const score = (n: number | null) => (n === null ? '–' : mark(n));
  // Without official answers there is no score.
  const scored = !(e.library && e.answers === 'missing');
  const stats: [string, string, string, string][] = [
    ...(scored
      ? ([
          ['Latest', score(e.latest), e.latest === null ? '' : `/${mark(e.marks)}`, c.blue],
          ['Best', score(e.best), e.best === null ? '' : `/${mark(e.marks)}`, c.green],
        ] as [string, string, string, string][])
      : []),
    ['Attempts', String(e.attempts), '', c.purple],
  ];
  return (
    // Not a button itself: it holds buttons. A tap anywhere opens the exam, a hold (or the right mouse button) asks about deleting it.
    <RightClick on={onHold}>
      <Pressable accessible={false} onPress={onOpen} onLongPress={onHold} delayLongPress={400}>
        <Card lift={5} pad={16} gap={14}>
          <Row gap={12} style={{ alignItems: 'flex-start' }}>
            <Tile size={46} bg={tint}>
              <Icon name={draft ? 'pencil' : 'file'} />
            </Tile>
            <Col flex>
              <T size={18} lh={24} w={800} lines={2}>
                {e.title}
              </T>
              <T size={14} lh={19} w={600} color={c.soft}>
                {[plural(e.questions, 'question'), minutes(e.durationMinutes), `${mark(e.marks)} marks`].join(' · ')}
              </T>
              {upcoming ? (
                <T size={14} lh={19} w={700}>
                  {`Opens ${when(e.startAt)}`}
                </T>
              ) : null}
              {e.removed ? (
                <Row style={{ marginTop: 6 }}>
                  <Tag title="Removed by Mindoviaa" bg={c.coral} />
                </Row>
              ) : null}
            </Col>
            {e.removed ? null : draft ? (
              <Tag title="Draft" bg={c.yellow} />
            ) : e.inProgress ? (
              <Tag title="In progress" bg={c.yellow} />
            ) : e.shared ? (
              <Tag title="Shared" bg={c.blue} />
            ) : null}
          </Row>
          {draft || e.shared ? null : (
            <Row gap={10}>
              {stats.map(([label, value, of, bg]) => (
                <Card key={label} bg={bg} pad={[8, 12]} radius={14} flex>
                  <T size={13} lh={17} w={700}>
                    {label}
                  </T>
                  <T size={22} lh={28} w={800} lines={1}>
                    {value}
                    <T size={14} lh={28} w={700} color={c.soft}>
                      {of}
                    </T>
                  </T>
                </Card>
              ))}
            </Row>
          )}
          <Row gap={10}>
            <Button
              title={draft ? 'Edit draft' : e.inProgress ? 'Continue' : e.shared || upcoming ? 'Open' : e.attempts ? 'Attempt again' : 'Start exam'}
              icon={draft ? 'pencil' : undefined}
              arrow={!draft}
              bg={c.yellow}
              height={46}
              flex
              onPress={onOpen}
            />
            {!draft && e.attempts ? <Button title="Results" icon="chart" height={46} onPress={() => go('attempts', { id: e._id })} /> : null}
            {e.removed || !e.questions || e.shared ? null : (
              <IconButton icon="share" label={`Share ${e.title}`} onPress={() => go('shareTo', { kind: 'exam', id: e._id, title: e.title })} style={{ borderRadius: 14 }} />
            )}
            {wide ? <IconButton icon="trash" label={`${e.library ? 'Remove' : 'Delete'} ${e.title}`} onPress={onHold} style={{ borderRadius: 14 }} /> : null}
          </Row>
        </Card>
      </Pressable>
    </RightClick>
  );
}
