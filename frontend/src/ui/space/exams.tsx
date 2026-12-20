import { Note, useLoad, Waiting } from '@/ui/data';
import { minutes, plural, when } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Card, Col, go, Press, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

import { AddRow, can, Heading, Quiet, type Space } from './shared';

type SpaceExam = {
  _id: string;
  title: string;
  questions: number;
  durationMinutes: number;
  startAt: string | null;
  endAt: string | null;
  state: 'open' | 'upcoming' | 'closed';
  staff: boolean;
  mine: 'none' | 'running' | 'done';
  attemptId: string | null;
};
type Draft = { _id: string; title: string; status: 'draft' | 'published'; questions: number };

/** Exams published to this institution. Staff also see the drafts they are still writing. */
export function Exams({ space }: { space: Space }) {
  const { staff } = can(space);
  const { data, error, reload } = useLoad<SpaceExam[]>(`/exams/space/${space._id}`);
  const mine = useLoad<Draft[]>(staff ? '/exams/mine' : null);
  const drafts = mine.data?.filter((e) => e.status === 'draft') ?? [];
  const open = (e: SpaceExam) => {
    if (e.staff || e.mine === 'none') go('instructions', { id: e._id });
    else go(e.mine === 'running' ? 'attempt' : 'result', { id: e.attemptId! });
  };
  if (!data) return <Waiting error={error} retry={reload} />;
  return (
    <>
      {can(space).may('exams.publish') ? <AddRow title="Make an exam" onPress={() => go('createExam')} /> : null}
      {data.length === 0 ? <Quiet text="No exams here yet." /> : null}
      <Grid min={380}>
        {data.map((e) => (
          <Press key={e._id} onPress={() => open(e)}>
            <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Tile size={46} bg={c.blue}>
                <Icon name="file" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  {e.title}
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  {[
                    plural(e.questions, 'question'),
                    minutes(e.durationMinutes),
                    e.state === 'upcoming' ? `opens ${when(e.startAt)}` : e.state === 'closed' ? 'closed' : e.endAt ? `until ${when(e.endAt)}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </T>
              </Col>
              {!e.staff && e.mine === 'done' ? (
                <Tag title="Done" bg={c.green} />
              ) : !e.staff && e.mine === 'running' ? (
                <Tag title="In progress" bg={c.yellow} />
              ) : (
                <Icon name="chevron" size={20} stroke={2.5} />
              )}
            </Card>
          </Press>
        ))}
      </Grid>
      {drafts.length ? (
        <>
          <Heading title="Your drafts" />
          <Grid min={380}>
            {drafts.map((d) => (
              <Press key={d._id} row gap={12} onPress={() => go('editExam', { id: d._id })}>
                <Tile size={46} bg={c.yellow}>
                  <Icon name="pencil" />
                </Tile>
                <Col flex>
                  <T size={17} w={700} lines={1}>
                    {d.title}
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                    {`${plural(d.questions, 'question')} · not published`}
                  </T>
                </Col>
                <Icon name="chevron" size={20} stroke={2.5} />
              </Press>
            ))}
          </Grid>
        </>
      ) : null}
      <Note bad text={mine.error ?? ''} />
    </>
  );
}
