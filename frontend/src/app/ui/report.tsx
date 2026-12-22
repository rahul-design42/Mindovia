import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, useAction } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import type { IconName } from '@/ui/icons';
import { RadioCards } from '@/ui/inputs';
import { back, Body, Button, Field, Footer, Header, Screen, T } from '@/ui/kit';
import { c } from '@/ui/theme';

type Reason = { key: string; icon: IconName; title: string; note: string };
const ABOUT_PEOPLE: Reason[] = [
  { key: 'harassment', icon: 'alert', title: 'Harassment or bullying', note: 'Threats, insults, unwanted contact' },
  { key: 'spam', icon: 'mail', title: 'Spam or a scam', note: 'Selling, links, repeated messages' },
  { key: 'inappropriate', icon: 'eye', title: 'Inappropriate', note: 'Sexual, hateful or violent' },
  { key: 'cheating', icon: 'file', title: 'Cheating', note: 'Sharing or selling exam answers' },
  { key: 'fake', icon: 'person', title: 'Pretending to be someone', note: 'A false name or role' },
  { key: 'other', icon: 'flag', title: 'Something else', note: 'Tell us below' },
];
const ABOUT_PLACES: Reason[] = [
  { key: 'fake', icon: 'building', title: 'Not a real institution', note: 'False name or details' },
  { key: 'inappropriate', icon: 'eye', title: 'Inappropriate', note: 'Sexual, hateful or violent' },
  { key: 'spam', icon: 'mail', title: 'Spam or a scam', note: 'Selling, or asking for money' },
  { key: 'other', icon: 'flag', title: 'Something else', note: 'Tell us below' },
];

/** Tells Mindoviaa about a person, a message or an institution. Opened with `kind`, `id` and the `name` shown at the top. */
export default function ReportScreen() {
  const { kind, id, name } = useLocalSearchParams<{ kind: 'user' | 'message' | 'institution'; id: string; name?: string }>();
  const reasons = kind === 'institution' ? ABOUT_PLACES : ABOUT_PEOPLE;
  const [at, setAt] = useState(0);
  const [details, setDetails] = useState('');
  const [done, setDone] = useState(false);
  const action = useAction();
  const other = reasons[at].key === 'other';
  const send = () =>
    action.run(async () => {
      await api.post('/reports', { kind, targetId: id, reason: reasons[at].key, description: details.trim() });
      setDone(true);
    });
  return (
    <Screen>
      <Header title="Report" />
      <Body gap={14}>
        <Note bad text={action.error} />
        {name ? (
          <T size={18} lh={24} w={800}>
            {kind === 'message' ? `A message from ${name}` : name}
          </T>
        ) : null}
        <RadioCards label="What is wrong" initial={0} onChange={setAt} items={reasons.map(({ icon, title, note }) => ({ icon, title, note }))} />
        <Field label={other ? 'What is wrong' : 'Details'} value={details} onChangeText={setDetails} maxLength={1000} multiline />
      </Body>
      <Footer>
        <Button title="Send report" dark flex bg={c.yellow} off={action.busy || (other && details.trim().length < 5)} onPress={send} />
      </Footer>
      <Confirm open={done} title="Thank you" text="We will look at it and let you know." onNo={back} />
    </Screen>
  );
}
