import { useEffect, useState } from 'react';

import api from '@/services/api';
import { day, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm, ReasonDialog } from '@/ui/dialog';
import { Body, Button, Card, Field, Header, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Filters, Grid } from '@/ui/wide';

type Exam = {
  _id: string;
  title: string;
  owner: string;
  institution: string;
  questions: number;
  durationMinutes: number;
  attempts: number;
  updatedAt: string;
  removed: boolean;
  reason: string;
};

/** Design 56: the exams institutions have published. One that breaks the rules can be taken down, and put back. */
export default function AdminExamsScreen() {
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [tab, setTab] = useState(0);
  const [removing, setRemoving] = useState<Exam | null>(null);
  const [restoring, setRestoring] = useState<Exam | null>(null);
  const action = useAction();
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 400);
    return () => clearTimeout(timer);
  }, [text]);
  const { data, error, reload } = useLoad<{ total: number; exams: Exam[] }>(`/admin/exams?q=${encodeURIComponent(q)}${tab ? '&state=removed' : ''}`);
  const act = async (work: () => Promise<unknown>) => {
    const done = await action.run(async () => {
      await work();
      await reload();
    });
    if (done) {
      setRemoving(null);
      setRestoring(null);
    }
  };
  return (
    <Screen size="page">
      <Header
        title="Exams"
        subtitle={data ? `${data.total} found${data.total > data.exams.length ? ` · newest ${data.exams.length} shown` : ''}` : undefined}
      />
      <Body>
        <Note bad text={removing ? '' : action.error} />
        <Filters>
          <Field icon="search" placeholder="Exam title" value={text} onChangeText={setText} autoCorrect={false} />
          <Tabs items={['All', 'Removed']} onChange={setTab} />
        </Filters>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : data.exams.length === 0 ? (
          <T w={600} color={c.soft}>
            {tab ? 'No exam has been removed.' : 'No exams match.'}
          </T>
        ) : (
          <Grid min={340} gap={18}>
            {data.exams.map((e) => (
              <Card key={e._id} lift={4} gap={10}>
                <T size={18} lh={23} w={800}>
                  {e.title}
                </T>
                <T size={14} lh={19} w={600} color={c.soft}>
                  {[e.institution, `by ${e.owner}`, day(e.updatedAt)].filter(Boolean).join(' · ')}
                </T>
                <Row gap={8} style={{ flexWrap: 'wrap' }}>
                  {e.removed ? <Tag title="Removed" bg={c.coral} /> : null}
                  <Tag title={`${e.questions} ${e.questions === 1 ? 'question' : 'questions'}`} bg={c.blue} />
                  <Tag title={`${e.durationMinutes} min`} />
                  <Tag title={`Taken ${e.attempts} ${e.attempts === 1 ? 'time' : 'times'}`} bg={c.green} />
                </Row>
                {e.removed && e.reason ? (
                  <T size={14} lh={19} w={600} color={c.bad}>
                    {e.reason}
                  </T>
                ) : null}
                {e.removed ? (
                  <Button title="Put back" height={44} off={action.busy} onPress={() => setRestoring(e)} />
                ) : (
                  <Button title="Remove" icon="trash" height={44} bg={c.coral} off={action.busy} onPress={() => setRemoving(e)} />
                )}
              </Card>
            ))}
          </Grid>
        )}
      </Body>
      <ReasonDialog
        open={!!removing}
        title={`Remove “${removing?.title}”?`}
        text="Students stop seeing it and cannot take it. Its owner keeps it and is told why."
        yes="Remove"
        busy={action.busy}
        error={action.error}
        onNo={() => setRemoving(null)}
        onYes={(reason) => void act(() => api.post(`/admin/exams/${removing!._id}/remove`, { reason }))}
      />
      <Confirm
        open={!!restoring}
        title={`Put “${restoring?.title}” back?`}
        yes="Put back"
        busy={action.busy}
        onNo={() => setRestoring(null)}
        onYes={() => void act(() => api.post(`/admin/exams/${restoring!._id}/restore`))}
      />
    </Screen>
  );
}
