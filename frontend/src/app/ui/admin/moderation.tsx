import { useState } from 'react';

import api from '@/services/api';
import { day, Empty, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Body, Button, Card, Field, Header, Row, Screen, T } from '@/ui/kit';
import { c } from '@/ui/theme';

type Item = {
  _id: string;
  name: string;
  institutionType: string;
  city?: string;
  createdAt: string;
  owner: { displayName: string; email: string } | null;
};

/** Design 57: Moderation. For now it holds institutions waiting for approval. */
export default function AdminModerationScreen() {
  const { data, error, reload } = useLoad<Item[]>('/institutions/admin/review');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const action = useAction();
  const decide = (item: Item, approve: boolean) =>
    action.run(async () => {
      await api.post(`/institutions/admin/${item._id}/decision`, {
        approve,
        note: approve ? '' : notes[item._id],
      });
      await reload();
    });
  return (
    <Screen>
      <Header title="Institutions to check" subtitle={data ? `${data.length} waiting · oldest first` : undefined} />
      <Body>
        <Note bad text={action.error} />
        {!data ? <Waiting error={error} retry={reload} /> : null}
        {data?.length === 0 ? <Empty icon="check" title="All clear" text="No institution is waiting for approval." /> : null}
        {data?.map((item) => (
          <Card key={item._id} pad={[16, 18]} lift={5} gap={10}>
            <T size={19} lh={24} w={800}>
              {item.name}
            </T>
            <T size={15} lh={21} w={600} color={c.soft}>
              {[item.institutionType, item.city, `sent ${day(item.createdAt)}`].filter(Boolean).join(' · ')}
            </T>
            <T size={15} lh={21} w={600}>
              {item.owner ? `${item.owner.displayName} · ${item.owner.email}` : 'The owner’s account is gone'}
            </T>
            <Field
              label="Reason, if you reject it (the owner sees this)"
              value={notes[item._id] ?? ''}
              onChangeText={(v) => setNotes({ ...notes, [item._id]: v })}
              maxLength={500}
            />
            <Row gap={12}>
              <Button title="Reject" bg={c.coral} height={46} flex off={action.busy} onPress={() => decide(item, false)} />
              <Button title="Approve" icon="check" bg={c.green} height={46} flex off={action.busy} onPress={() => decide(item, true)} />
            </Row>
          </Card>
        ))}
      </Body>
    </Screen>
  );
}
