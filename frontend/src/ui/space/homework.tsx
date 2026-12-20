import { useState } from 'react';

import { useLoad, Waiting } from '@/ui/data';
import { mark, when } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Card, Col, go, Press, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

import { ClassFilter, type TaughtClass } from './library';
import { AddRow, Quiet, type Space } from './shared';

export type WorkState = 'todo' | 'missing' | 'submitted' | 'checked';
type Item = {
  _id: string;
  title: string;
  subject: string;
  dueAt: string;
  maxMarks: number;
  class: { _id: string; name: string };
  /** For a student. */
  state?: WorkState;
  late?: boolean;
  marks?: number | null;
  /** For a teacher. */
  students?: number;
  handedIn?: number;
  toCheck?: number;
};

/** How a piece of homework stands for one student, as a tag. */
export function StateTag({ state, late, marks, maxMarks }: { state: WorkState; late?: boolean; marks?: number | null; maxMarks: number }) {
  if (state === 'checked') return <Tag title={marks === null || marks === undefined ? 'Checked' : `${mark(marks)} / ${maxMarks}`} bg={c.green} />;
  if (state === 'submitted') return <Tag title={late ? 'Handed in late' : 'Handed in'} bg={c.blue} />;
  return state === 'missing' ? <Tag title="Missing" bg={c.coral} /> : <Tag title="To do" bg={c.yellow} />;
}

/** Design 38: homework of the person's classes. Students see what is to do; teachers see how much came in. */
export function Homework({ space, classId = '' }: { space: Space; classId?: string }) {
  const [only, setOnly] = useState(classId);
  const { data, error, reload } = useLoad<{ classes: TaughtClass[]; items: Item[] }>(`/homework?institutionId=${space._id}`);
  if (!data) return <Waiting error={error} retry={reload} />;
  const shown = data.items.filter((h) => !only || h.class._id === only);
  const mayAdd = data.classes.some((k) => k.teaches && (!only || k._id === only));
  return (
    <>
      <ClassFilter classes={data.classes} value={only} onChange={setOnly} />
      {mayAdd ? <AddRow title="Give homework" onPress={() => go('createHomework', { id: space._id, classId: only })} /> : null}
      {shown.length === 0 ? <Quiet text="No homework yet." /> : null}
      <Grid min={380}>
        {shown.map((h) => (
          <Press key={h._id} onPress={() => go('homework', { id: h._id })}>
            <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Tile size={46} bg={c.purple}>
                <Icon name="pencil" />
              </Tile>
              <Col flex gap={2}>
                <T size={17} w={700} lines={2}>
                  {h.title}
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  {[only ? '' : h.class.name, h.subject].filter(Boolean).join(' · ') || `Due ${when(h.dueAt)}`}
                </T>
                {(only ? '' : h.class.name) || h.subject ? (
                  <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                    {`Due ${when(h.dueAt)}`}
                  </T>
                ) : null}
                {h.state ? null : (
                  <T size={14} lh={18} w={600} color={c.soft}>
                    {`${h.handedIn} of ${h.students} handed in`}
                  </T>
                )}
              </Col>
              {h.state ? (
                <StateTag state={h.state} late={h.late} marks={h.marks} maxMarks={h.maxMarks} />
              ) : h.toCheck ? (
                <Tag title={`${h.toCheck} to check`} bg={c.coral} />
              ) : (
                <Icon name="chevron" size={20} stroke={2.5} />
              )}
            </Card>
          </Press>
        ))}
      </Grid>
    </>
  );
}
