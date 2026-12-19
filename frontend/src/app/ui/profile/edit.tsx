import { useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { Note, useAction } from '@/ui/data';
import { back, Body, Button, Field, Footer, Header, Screen } from '@/ui/kit';
import { pickPicture, PictureEditor, sendPicture } from '@/ui/pictures';
import type { User } from '@/types';

export default function EditProfileScreen() {
  const { user } = useAuth();
  // The form copies the profile when it starts, so wait until the profile is there.
  return user ? <EditProfile key={user._id} user={user} /> : null;
}

function EditProfile({ user }: { user: User }) {
  const { updateUser } = useAuth();
  const [displayName, setName] = useState(user.displayName ?? '');
  const [city, setCity] = useState<string>(user.preferences?.city ?? '');
  const { busy, error, run } = useAction();
  const photo = useAction();
  const changePhoto = () =>
    photo.run(async () => {
      const picked = await pickPicture();
      if (picked) updateUser((await sendPicture('put', '/users/profile', 'avatar', picked)).data.data);
    });
  const removePhoto = () => photo.run(async () => updateUser((await api.put('/users/profile', { removeAvatar: true })).data.data));
  const ready = !!displayName.trim();
  const save = () =>
    run(async () => {
      const body = {
        displayName,
        preferences: { city: city.trim() },
      };
      updateUser((await api.put('/users/profile', body)).data.data);
      back();
    });
  return (
    <Screen>
      <Header title="Edit profile" />
      <Body>
        <PictureEditor uri={user.avatar} name={user.displayName} what="photo" busy={photo.busy} onPick={changePhoto} onRemove={removePhoto} />
        <Note bad text={photo.error} />
        <Field label="Your name" value={displayName} onChangeText={setName} maxLength={60} />
        <Field label="City" value={city} onChangeText={setCity} maxLength={80} />
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button title={busy ? 'Saving…' : 'Save'} dark iconRight="check" flex off={busy || !ready} onPress={save} />
      </Footer>
    </Screen>
  );
}
