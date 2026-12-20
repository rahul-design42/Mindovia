import { useState } from 'react';

import { day, useLoad, Waiting } from '@/ui/data';
import { Icon } from '@/ui/icons';
import { Card, Chips, Col, go, Press, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

import { AddRow, Quiet, type Space } from './shared';

export type TaughtClass = { _id: string; name: string; subjects: string[]; teaches: boolean };
export type Material = {
  _id: string;
  kind: 'note' | 'lecture';
  title: string;
  subject: string;
  class: { _id: string; name: string };
  by: string;
  createdAt: string;
};

/** The classes to choose between, when there is more than one. Gives '' for all of them. */
export function ClassFilter({ classes, value, onChange }: { classes: TaughtClass[]; value: string; onChange: (id: string) => void }) {
  if (classes.length < 2) return null;
  return (
    <Chips
      items={['All', ...classes.map((k) => k.name)]}
      value={[Math.max(0, classes.findIndex((k) => k._id === value) + 1)]}
      onPick={([i]) => onChange(i ? classes[i - 1]._id : '')}
    />
  );
}

/** Design 36: notes and lectures of the person's classes. Teachers of a class add to it. */
export function Library({ space, classId = '' }: { space: Space; classId?: string }) {
  const [only, setOnly] = useState(classId);
  const { data, error, reload } = useLoad<{ classes: TaughtClass[]; items: Material[] }>(`/materials?institutionId=${space._id}`);
  if (!data) return <Waiting error={error} retry={reload} />;
  const shown = data.items.filter((m) => !only || m.class._id === only);
  const mayAdd = data.classes.some((k) => k.teaches && (!only || k._id === only));
  return (
    <>
      <ClassFilter classes={data.classes} value={only} onChange={setOnly} />
      {mayAdd ? <AddRow title="Add a note or lecture" onPress={() => go('shareResource', { id: space._id, classId: only })} /> : null}
      {shown.length === 0 ? <Quiet text="Nothing here yet." /> : null}
      <Grid min={380}>
        {shown.map((m) => (
          <Press key={m._id} onPress={() => go('lecture', { id: m._id })}>
            <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Tile size={46} bg={m.kind === 'lecture' ? c.coral : c.blue}>
                <Icon name={m.kind === 'lecture' ? 'play' : 'file'} />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={2}>
                  {m.title}
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  {[only ? '' : m.class.name, m.subject, m.by, day(m.createdAt)].filter(Boolean).join(' · ')}
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Card>
          </Press>
        ))}
      </Grid>
    </>
  );
}
