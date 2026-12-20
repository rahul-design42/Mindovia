import { useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { type Age, AgeFields, ageFields, ageOk, Agree, NO_AGE } from '@/ui/age';
import { Note, useAction } from '@/ui/data';
import { Body, Button, Footer, Link, Screen, T } from '@/ui/kit';

/** Asked once, of students whose account is from before dates of birth were asked. Nothing else opens until then. */
export default function AgeScreen() {
  const { updateUser, signOut } = useAuth();
  const [age, setAge] = useState<Age>(NO_AGE);
  const { busy, error, run } = useAction();
  const save = () => run(async () => updateUser((await api.put('/account/age', { ...ageFields(age), agree: true })).data.data));
  return (
    <Screen>
      <Body top={56} gap={18} right={26}>
        <T size={30} lh={36} w={800}>
          When were you born?
        </T>
        <AgeFields value={age} onChange={setAge} />
        <Note bad text={error} />
      </Body>
      <Footer column>
        <Agree />
        <Button title={busy ? 'Saving…' : 'Continue'} dark arrow off={busy || !ageOk(age)} onPress={save} />
        <Link title="Sign out" onPress={signOut} style={{ alignSelf: 'center' }} />
      </Footer>
    </Screen>
  );
}
