import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import api from '@/services/api';
import { type ChatDetail, PeoplePicker } from '@/ui/chat';
import { Note, useAction, useLoad } from '@/ui/data';
import { sendForm } from '@/ui/files';
import { Icon } from '@/ui/icons';
import { back, Body, Button, Field, Footer, Header, Row, Screen, Tile } from '@/ui/kit';
import { Avatar, type Picked, pickPicture } from '@/ui/pictures';
import { R } from '@/ui/routes';
import { c } from '@/ui/theme';

/** Design 48: a new group, its name, picture and people. Opened with a group's `id` it adds people to that group instead. */
export default function CreateGroupScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const group = useLoad<ChatDetail>(id ? `/chat/conversations/${id}` : null);
  const [name, setName] = useState('');
  const [picture, setPicture] = useState<Picked | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const { busy, error, run } = useAction();

  const save = () =>
    run(async () => {
      if (id) {
        await api.post(`/chat/conversations/${id}/members`, { userIds: picked });
        return back();
      }
      const res = await sendForm(
        'post',
        '/chat/conversations/group',
        { name: name.trim(), memberIds: picked },
        picture ? [{ field: 'avatar', file: { ...picture, size: 0 } }] : [],
      );
      router.replace({ pathname: R.conversation, params: { id: res.data.data._id } } as never);
    });
  const ready = picked.length > 0 && (id ? true : name.trim().length >= 2);

  return (
    <Screen>
      <Header title={id ? 'Add people' : 'New group'} />
      <Body gap={14} left={12} right={16}>
        <Note bad text={error} />
        {id ? null : (
          <Row gap={12} style={{ paddingHorizontal: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Group picture"
              onPress={() => void run(async () => setPicture((await pickPicture()) ?? picture))}
            >
              {picture ? (
                <Avatar uri={picture.uri} name={name} size={50} square />
              ) : (
                <Tile size={50} radius={14} bg={c.purple}>
                  <Icon name="image" />
                </Tile>
              )}
            </Pressable>
            <View style={{ flex: 1 }}>
              <Field placeholder="Group name" maxLength={60} onChangeText={setName} />
            </View>
          </Row>
        )}
        <PeoplePicker picked={picked} onPick={setPicked} onlyKnown without={group.data?.members.map((m) => m._id)} />
      </Body>
      <Footer>
        <Button
          title={id ? (picked.length ? `Add ${picked.length}` : 'Add') : picked.length ? `Make group with ${picked.length}` : 'Make group'}
          dark
          flex
          bg={c.yellow}
          off={!ready || busy}
          onPress={save}
        />
      </Footer>
    </Screen>
  );
}
