import { useState } from 'react';

import api from '@/services/api';
import { Note, useAction } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { RadioCards } from '@/ui/inputs';
import { back, Body, Button, Field, Footer, Header, Screen } from '@/ui/kit';
import { c } from '@/ui/theme';

const WHO = [
  { key: 'all', icon: 'globe', title: 'Everyone', note: 'Every account' },
  { key: 'students', icon: 'grad', title: 'Students', note: 'Student accounts only' },
  { key: 'teachers', icon: 'person', title: 'Teachers', note: 'Teacher accounts only' },
  { key: 'institutions', icon: 'building', title: 'Institutions', note: 'Institution accounts only' },
] as const;

/** One message from Mindoviaa to everyone, or to one kind of account. It arrives under each person's bell. */
export default function AdminAnnounceScreen() {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [who, setWho] = useState(0);
  const [asking, setAsking] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const action = useAction();
  const send = async () => {
    await action.run(async () => {
      const res = await api.post('/admin/announce', { title: title.trim(), message: message.trim(), audience: WHO[who].key });
      setSent(res.data.data.sent);
    });
    setAsking(false);
  };
  return (
    <Screen>
      <Header title="Announcement" />
      <Body gap={14}>
        <Note bad text={action.error} />
        <Field label="Title" value={title} onChangeText={setTitle} maxLength={100} />
        <Field label="Message" value={message} onChangeText={setMessage} maxLength={300} multiline />
        <RadioCards label="Who it is for" initial={0} onChange={setWho} items={WHO.map(({ icon, title: t, note }) => ({ icon, title: t, note }))} />
      </Body>
      <Footer>
        <Button title="Send" dark flex bg={c.yellow} off={action.busy || title.trim().length < 3} onPress={() => setAsking(true)} />
      </Footer>
      <Confirm
        open={asking}
        title={`Send to ${WHO[who].title.toLowerCase()}?`}
        text="It cannot be taken back."
        yes="Send"
        busy={action.busy}
        onNo={() => setAsking(false)}
        onYes={() => void send()}
      />
      <Confirm open={sent !== null} title="Sent" text={`It went to ${sent} ${sent === 1 ? 'person' : 'people'}.`} onNo={back} />
    </Screen>
  );
}
