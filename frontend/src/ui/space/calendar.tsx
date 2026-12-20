import { useState } from 'react';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { when } from '@/ui/exams';
import { Button, Card, Chips, Col, Field, go, Link, Press, Row, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { FORM, Grid } from '@/ui/wide';
import { WhenPicker } from '@/ui/when';

import { AddRow, can, Quiet, type Space } from './shared';

export type CalendarEvent = { _id: string; title: string; description: string; eventType: string; date: string; mine: boolean };
type SpaceExam = { _id: string; title: string; startAt: string | null; state: string };

// What people call each kind, and what the server calls it.
const KINDS = [
  ['Class', 'Lecture'],
  ['Exam', 'Exam'],
  ['Deadline', 'Deadline'],
  ['Holiday', 'Holiday'],
  ['Event', 'Workshop'],
  ['Other', 'Notice'],
];
const TINT: Record<string, string> = { Lecture: c.blue, Exam: c.purple, Deadline: c.coral, Holiday: c.green, Workshop: c.yellow, Notice: c.white };
export const kindName = (type: string) => KINDS.find((k) => k[1] === type)?.[0] ?? type;

/** From the start of today onwards, soonest first. */
export const upcoming = <T extends { date: string }>(events: T[]) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return events.filter((e) => new Date(e.date) >= start).sort((a, b) => a.date.localeCompare(b.date));
};

export function EventRow({
  title,
  at,
  note,
  bg = c.blue,
  right,
  onPress,
}: {
  title: string;
  at: string;
  note: string;
  bg?: string;
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  const d = new Date(at);
  // The delete link sits beside the row, not inside it: a button cannot hold another button.
  return (
    <Row gap={12}>
      <Press row gap={12} onPress={onPress} disabled={!onPress} style={{ flex: 1 }}>
        <Tile size={48} bg={bg}>
          <T size={11} lh={13} w={800}>
            {d.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase()}
          </T>
          <T size={18} lh={21} w={800}>
            {d.getDate()}
          </T>
        </Tile>
        <Col flex>
          <T size={17} w={700} lines={1}>
            {title}
          </T>
          <T size={14} lh={18} w={600} color={c.soft} lines={2}>
            {note}
          </T>
        </Col>
      </Press>
      {right}
    </Row>
  );
}

/** The institution's dates: classes, exams, deadlines, holidays. Scheduled exams appear by themselves. */
export function Calendar({ space }: { space: Space }) {
  const events = useLoad<CalendarEvent[]>(`/institutions/${space._id}/calendar`);
  const exams = useLoad<SpaceExam[]>(`/exams/space/${space._id}`);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState(0);
  const [date, setDate] = useState<Date | null>(null);
  const [note, setNote] = useState('');
  const [sure, setSure] = useState('');
  const action = useAction();
  const add = () =>
    action.run(async () => {
      await api.post(`/institutions/${space._id}/calendar`, { title, eventType: KINDS[kind][1], date: date!.toISOString(), description: note });
      setTitle('');
      setNote('');
      setDate(null);
      setAdding(false);
      await events.reload();
    });
  const remove = (id: string) =>
    action.run(async () => {
      await api.delete(`/institutions/${space._id}/calendar/${id}`);
      await events.reload();
    });
  if (!events.data) return <Waiting error={events.error} retry={events.reload} />;

  const rows = upcoming([
    ...events.data.map((e) => ({ ...e, exam: false })),
    ...(exams.data ?? [])
      .filter((x) => x.startAt)
      .map((x) => ({ _id: x._id, title: x.title, description: '', eventType: 'Exam', date: x.startAt!, mine: false, exam: true })),
  ]);
  return (
    <>
      {!can(space).may('calendar.add') ? null : adding ? (
        <Card lift={4} gap={10} style={FORM}>
          <Field label="What is it?" value={title} onChangeText={setTitle} maxLength={120} autoFocus />
          <Chips items={KINDS.map((k) => k[0])} initial={[kind]} onPick={(picked) => setKind(picked[0] ?? 0)} />
          {date ? (
            <T size={15} lh={20} w={700}>
              {when(date.toISOString())}
            </T>
          ) : null}
          <WhenPicker value={date} onChange={setDate} />
          <Field label="Note, if any" value={note} onChangeText={setNote} maxLength={500} placeholder="Room, link or what to bring" />
          <Row gap={10}>
            <Button title="Cancel" height={42} flex onPress={() => setAdding(false)} />
            <Button
              title={action.busy ? 'Adding…' : 'Add'}
              icon="check"
              bg={c.green}
              height={42}
              flex
              off={action.busy || !title.trim() || !date}
              onPress={add}
            />
          </Row>
        </Card>
      ) : (
        <AddRow title="Add a date" onPress={() => setAdding(true)} />
      )}
      <Note bad text={action.error} />
      {rows.length === 0 ? <Quiet text="Nothing is coming up." /> : null}
      <Grid rows min={400}>
        {rows.map((e) => (
          <EventRow
            key={e._id}
            title={e.title}
            at={e.date}
            bg={TINT[e.eventType]}
            note={[kindName(e.eventType), when(e.date).split(', ').slice(-1)[0], e.description].filter(Boolean).join(' · ')}
            onPress={e.exam ? () => go('instructions', { id: e._id }) : undefined}
            right={
              e.mine ? (
                <Link title={sure === e._id ? 'Tap again' : 'Delete'} onPress={() => (sure === e._id ? void remove(e._id) : setSure(e._id))} />
              ) : undefined
            }
          />
        ))}
      </Grid>
    </>
  );
}
