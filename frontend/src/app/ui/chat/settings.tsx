import api from '@/services/api';
import { type Person, PersonRow } from '@/ui/chat';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { RadioCards } from '@/ui/inputs';
import { Body, Button, Col, Header, Screen } from '@/ui/kit';
import { Heading } from '@/ui/space/shared';

const WHO = ['Everyone', 'Contacts'];

/** Design 50: who may write to me, and the people I have blocked. */
export default function ChatSettingsScreen() {
  const settings = useLoad<{ messageMe: string; child: boolean }>('/chat/settings');
  const blocked = useLoad<Person[]>('/chat/blocks');
  const { busy, error, run } = useAction();

  return (
    <Screen>
      <Header title="Chat settings" />
      <Body gap={14}>
        <Note bad text={error} />
        {!settings.data || !blocked.data ? (
          <Waiting error={settings.error ?? blocked.error} retry={settings.reload} />
        ) : (
          <>
            <Heading title="Who can message me" />
            {settings.data.child ? (
              <Note icon="building" text="People of your classes, other students under 18 and your institution" />
            ) : (
              <RadioCards
                label="Who can message me"
                initial={Math.max(0, WHO.indexOf(settings.data.messageMe))}
                onChange={(i) => void run(() => api.put('/chat/settings', { messageMe: WHO[i] }))}
                items={[
                  { icon: 'globe', title: 'Anyone', note: 'You allow or block new people' },
                  { icon: 'building', title: 'My institutions only', note: 'Teachers, classmates and staff' },
                ]}
              />
            )}
            {blocked.data.length ? (
              <>
                <Heading title="Blocked" />
                <Col gap={2}>
                  {blocked.data.map((p) => (
                    <PersonRow
                      key={p._id}
                      person={p}
                      right={
                        <Button
                          title="Unblock"
                          height={40}
                          off={busy}
                          onPress={() =>
                            run(async () => {
                              await api.delete(`/chat/blocks/${p._id}`);
                              await blocked.reload();
                            })
                          }
                        />
                      }
                    />
                  ))}
                </Col>
              </>
            ) : null}
          </>
        )}
      </Body>
    </Screen>
  );
}
