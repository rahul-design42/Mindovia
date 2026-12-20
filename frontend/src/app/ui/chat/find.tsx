import { router } from 'expo-router';

import api from '@/services/api';
import { PeoplePicker, type Person } from '@/ui/chat';
import { Note, useAction } from '@/ui/data';
import { Body, go, Header, Screen } from '@/ui/kit';
import { R } from '@/ui/routes';
import { AddRow } from '@/ui/space/shared';

/** Opens the chat with a person in place of the current screen, so Back returns to where one came from. */
export async function openChatWith(userId: string) {
  const res = await api.post('/chat/conversations/direct', { userId });
  router.replace({ pathname: R.conversation, params: { id: res.data.data._id } } as never);
}

/** Design 47: choose who to write to, or start a group. */
export default function FindPeopleScreen() {
  const { error, run } = useAction();
  return (
    <Screen>
      <Header title="New chat" />
      <Body gap={12} left={12} right={16}>
        <Note bad text={error} />
        <PeoplePicker
          onOpen={(p: Person) => void run(() => openChatWith(p._id))}
          top={<AddRow title="New group" onPress={() => go('createGroup')} />}
        />
      </Body>
    </Screen>
  );
}
