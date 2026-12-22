import { useGlobalSearchParams, usePathname } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import type { ChatRow } from '@/ui/chat';
import { ChatList } from '@/ui/chat-list';
import { useLoadAlways } from '@/ui/data';
import { go, IconButton, Row, T } from '@/ui/kit';
import { useLiveLink } from '@/ui/live';
import { R } from '@/ui/routes';
import { c } from '@/ui/theme';
import { FrameContext, useWide } from '@/ui/wide';

import { AuthSide } from './landing';
import { openChat, Sidebar } from './sidebar';

/**
 * What stands around the screens in a wide window: the sidebar, and in Messages the list of chats; before signing in,
 * a side that says what Mindoviaa is. A running exam has the window to itself. On a phone there is nothing around them.
 * The screens stay the same element all the time, so nothing typed is lost when the window changes its width.
 */
export function Frame({ children, ready }: { children: React.ReactNode; ready: boolean }) {
  const wide = useWide();
  const path = usePathname();
  const { user } = useAuth();
  const auth = path.startsWith('/ui/auth/');
  const alone = !wide || !ready || path === R.attempt || (!user && !auth);
  const app = !alone && !auth && !!user;
  return (
    <FrameContext.Provider value={!alone && auth ? 'auth' : app ? 'app' : 'bare'}>
      <View style={s.all}>
        {app ? <Sidebar key="side" /> : !alone && auth ? <AuthSide key="side" /> : null}
        {app && (path === R.inbox || path.startsWith(`${R.inbox}/`)) ? <Chats key="chats" path={path} /> : null}
        <View key="screens" style={[s.screens, !alone && auth && s.auth]}>
          {children}
        </View>
      </View>
    </FrameContext.Provider>
  );
}

function Chats({ path }: { path: string }) {
  const { id } = useGlobalSearchParams<{ id?: string }>();
  const { reconnects } = useLiveLink();
  const inbox = useLoadAlways<{ chats: ChatRow[] }>('/chat/conversations', `${path}${reconnects}`);
  const open = useCallback((next: string) => openChat(path, next), [path]);
  return (
    <View style={s.chats}>
      <Row gap={10} style={s.chatsHead}>
        <T size={24} lh={30} w={800} heading style={{ flex: 1 }}>
          Messages
        </T>
        <IconButton icon="gear" label="Chat settings" onPress={() => go('chatSettings')} />
        <IconButton icon="plus" label="New chat" bg={c.yellow} onPress={() => go('findPeople')} />
      </Row>
      <ScrollView contentContainerStyle={s.chatsList}>
        <ChatList inbox={inbox} open={path === R.conversation || path === R.groupInfo ? id : undefined} onOpen={open} />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  all: { flex: 1, flexDirection: 'row', backgroundColor: c.cream },
  screens: { flex: 1, minWidth: 0 },
  auth: { flexGrow: 0, flexShrink: 0, flexBasis: '46%', minWidth: 520, maxWidth: 680 },
  chats: { width: 340, borderRightWidth: 2.5, borderColor: c.ink },
  chatsHead: { alignItems: 'center', paddingTop: 24, paddingBottom: 10, paddingLeft: 18, paddingRight: 18 },
  chatsList: { paddingHorizontal: 8, paddingBottom: 20, gap: 8 },
});
