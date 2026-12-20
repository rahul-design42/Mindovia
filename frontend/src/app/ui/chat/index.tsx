import type { ChatRow } from '@/ui/chat';
import { ChatList } from '@/ui/chat-list';
import { today, useLoad } from '@/ui/data';
import { Body, BottomNav, Button, go, IconButton, Row, Screen, T, Tile, TopBar, useTitle } from '@/ui/kit';
import { Icon } from '@/ui/icons';
import { c } from '@/ui/theme';
import { useWide } from '@/ui/wide';
import { View } from 'react-native';

/** Design 45: every chat and group. In a wide window the list stands beside the chat (ui/web/frame.tsx), so here is only the place where a chat opens. */
export default function InboxScreen() {
  return useWide() ? <NoChat /> : <Inbox />;
}

function Inbox() {
  const inbox = useLoad<{ chats: ChatRow[] }>('/chat/conversations');
  return (
    <Screen>
      <TopBar
        eyebrow={today()}
        title="Messages"
        right={
          <Row gap={10}>
            <IconButton icon="gear" label="Chat settings" onPress={() => go('chatSettings')} />
            <IconButton icon="plus" label="New chat" bg={c.yellow} onPress={() => go('findPeople')} />
          </Row>
        }
      />
      <Body gap={10} left={12} right={16}>
        <ChatList inbox={inbox} onOpen={(id) => go('conversation', { id })} />
      </Body>
      <BottomNav active="Messages" />
    </Screen>
  );
}

function NoChat() {
  useTitle('Messages');
  return (
    <Screen size="full">
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32 }}>
        <Tile size={72} bg={c.yellow} radius={20}>
          <Icon name="chat" size={34} />
        </Tile>
        <T size={22} lh={28} w={800}>
          Your messages
        </T>
        <Button title="New chat" icon="plus" padX={22} onPress={() => go('findPeople')} />
      </View>
    </Screen>
  );
}
