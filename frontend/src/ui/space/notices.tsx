import { useState } from 'react';

import api from '@/services/api';
import { day, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Button, Card, Field, Link, Row, T } from '@/ui/kit';
import { c } from '@/ui/theme';
import { FORM, Grid } from '@/ui/wide';

import { AddRow, can, Quiet, type Space } from './shared';

export type Notice = { _id: string; title: string; message: string; createdAt: string; author: { displayName: string } | null; mine: boolean };

/** Notices from the staff to everyone in the institution. */
export function Notices({ space }: { space: Space }) {
  const { data, error, reload } = useLoad<Notice[]>(`/announcements?institutionId=${space._id}`);
  const [writing, setWriting] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sure, setSure] = useState('');
  const action = useAction();
  const post = () =>
    action.run(async () => {
      await api.post('/announcements', { institutionId: space._id, title, message });
      setTitle('');
      setMessage('');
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
      {!can(space).may('notices.post') ? null : writing ? (
        <Card lift={4} gap={10} style={FORM}>
          <Field label="Title" value={title} onChangeText={setTitle} maxLength={120} autoFocus />
          <Field
            label="Notice"
            value={message}
            onChangeText={setMessage}
            maxLength={2000}
            multiline
            boxStyle={{ minHeight: 96, paddingVertical: 10 }}
          />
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
          <Card key={n._id} lift={4} gap={6}>
            <T size={17} lh={23} w={800}>
              {n.title}
            </T>
            <T size={15} lh={22} w={600}>
              {n.message}
            </T>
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
