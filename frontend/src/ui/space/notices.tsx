import { useState } from 'react';

import api from '@/services/api';
import { day, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Button, Card, Chips, Col, Field, Link, Row, T, Tag } from '@/ui/kit';
import { c } from '@/ui/theme';
import { FORM, Grid } from '@/ui/wide';

import { AddRow, can, Quiet, type Space } from './shared';

export type Notice = {
  _id: string;
  title: string;
  message: string;
  createdAt: string;
  author: { displayName: string } | null;
  targetClasses?: { _id: string; name: string }[];
  targetSubjects?: string[];
  mine: boolean;
};

type ClassOption = { _id: string; name: string; subjects: string[] };

/** Notices from the staff — either for the whole institution or targeted to multiple classes & subjects. */
export function Notices({ space }: { space: Space }) {
  const { data, error, reload } = useLoad<Notice[]>(`/announcements?institutionId=${space._id}`);
  const canPost = can(space).may('notices.post');
  const classesLoad = useLoad<{ classes: ClassOption[] }>(canPost ? `/materials?institutionId=${space._id}` : null);
  const classes = classesLoad.data?.classes ?? [];

  const [writing, setWriting] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [pickedClasses, setPickedClasses] = useState<number[]>([]);
  const [pickedSubjects, setPickedSubjects] = useState<number[]>([]);
  const [sure, setSure] = useState('');
  const action = useAction();

  const selectedClassObjs = pickedClasses.map((i) => classes[i]).filter(Boolean);
  const availableSubjects = [...new Set(selectedClassObjs.flatMap((k) => k.subjects))];

  const post = () =>
    action.run(async () => {
      await api.post('/announcements', {
        institutionId: space._id,
        title,
        message,
        targetClasses: selectedClassObjs.map((k) => k._id),
        targetSubjects: pickedSubjects.map((i) => availableSubjects[i]).filter(Boolean),
      });
      setTitle('');
      setMessage('');
      setPickedClasses([]);
      setPickedSubjects([]);
      setWriting(false);
      await reload();
    });
  const remove = (id: string) =>
    action.run(async () => {
      await api.delete(`/announcements/${id}`);
      await reload();
    });
  if (!data) return <Waiting error={error} retry={reload} />;
  return (
    <>
      {!canPost ? null : writing ? (
        <Card lift={4} gap={12} style={FORM}>
          <Field label="Title" value={title} onChangeText={setTitle} maxLength={120} autoFocus />
          <Field
            label="Notice"
            value={message}
            onChangeText={setMessage}
            maxLength={2000}
            multiline
            boxStyle={{ minHeight: 96, paddingVertical: 10 }}
          />
          {classes.length ? (
            <Col gap={6}>
              <T size={14} lh={18} w={700} color={c.soft}>
                Classes (optional — leave empty for everyone)
              </T>
              <Chips
                multi
                items={classes.map((k) => k.name)}
                value={pickedClasses}
                onPick={(next) => {
                  setPickedClasses(next);
                  setPickedSubjects([]);
                }}
              />
            </Col>
          ) : null}
          {availableSubjects.length ? (
            <Col gap={6}>
              <T size={14} lh={18} w={700} color={c.soft}>
                Courses / Subjects (optional)
              </T>
              <Chips
                multi
                items={availableSubjects}
                value={pickedSubjects}
                onPick={setPickedSubjects}
              />
            </Col>
          ) : null}
          <Row gap={10}>
            <Button title="Cancel" height={42} flex onPress={() => setWriting(false)} />
            <Button
              title={action.busy ? 'Posting…' : 'Post'}
              icon="send"
              bg={c.green}
              height={42}
              flex
              off={action.busy || !title.trim() || !message.trim()}
              onPress={post}
            />
          </Row>
        </Card>
      ) : (
        <AddRow title="Post a notice" onPress={() => setWriting(true)} />
      )}
      <Note bad text={action.error} />
      {data.length === 0 ? <Quiet text="No notices yet." /> : null}
      <Grid min={400}>
        {data.map((n) => (
          <Card key={n._id} lift={4} gap={8}>
            <T size={17} lh={23} w={800}>
              {n.title}
            </T>
            <T size={15} lh={22} w={600}>
              {n.message}
            </T>
            {n.targetClasses?.length || n.targetSubjects?.length ? (
              <Row gap={6} style={{ flexWrap: 'wrap' }}>
                {(n.targetClasses ?? []).map((cls) => (
                  <Tag key={cls._id} title={cls.name} bg={c.blue} />
                ))}
                {(n.targetSubjects ?? []).map((sub) => (
                  <Tag key={sub} title={sub} bg={c.yellow} />
                ))}
              </Row>
            ) : null}
            <Row gap={10} style={{ justifyContent: 'space-between' }}>
              <T size={14} lh={18} w={600} color={c.soft} lines={1} style={{ flex: 1 }}>
                {[n.author?.displayName, day(n.createdAt)].filter(Boolean).join(' · ')}
              </T>
              {n.mine ? (
                <Link
                  title={sure === n._id ? 'Tap again to delete' : 'Delete'}
                  onPress={() => (sure === n._id ? void remove(n._id) : setSure(n._id))}
                />
              ) : null}
            </Row>
          </Card>
        ))}
      </Grid>
    </>
  );
}
