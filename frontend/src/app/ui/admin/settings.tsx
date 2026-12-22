import { useState } from 'react';
import { Pressable } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import type { AdminUser } from '@/ui/admin';
import { day, Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { Body, Button, Card, Col, Field, go, Header, MenuRow, Row, Screen, T, Tag, Toggle } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

type Settings = { maintenance: boolean; maintenanceMessage: string; minVersion: string; storeUrl: string; supportEmail: string; team: AdminUser[] };
type Draft = Partial<Omit<Settings, 'team'>>;

/** Design 58: the platform's switches, its admin team, and speaking to everyone. */
export default function AdminSettingsScreen() {
  const { user } = useAuth();
  const { data, error, reload } = useLoad<Settings>('/admin/settings');
  const [draft, setDraft] = useState<Draft>({});
  const action = useAction();
  const set = (change: Draft) => setDraft({ ...draft, ...change });
  const changed = !!data && (Object.keys(draft) as (keyof Draft)[]).some((k) => draft[k] !== data[k]);
  const closing = draft.maintenance ?? data?.maintenance ?? false;
  const save = () =>
    action.run(async () => {
      await api.put('/admin/settings', draft);
      await reload();
      setDraft({});
    });

  return (
    <Screen>
      <Header title="Platform settings" />
      <Body gap={16}>
        <Note bad text={action.error} />
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : (
          <>
            <Card lift={5} gap={12} bg={closing ? c.coral : c.white}>
              <Row gap={12}>
                <Col flex>
                  <T size={18} lh={23} w={800} heading>
                    Closed for maintenance
                  </T>
                  <T size={14} lh={19} w={600} color={closing ? c.ink : c.soft}>
                    Only admins can use the app
                  </T>
                </Col>
                <Toggle
                  key={String(data.maintenance)}
                  label="Closed for maintenance"
                  initial={data.maintenance}
                  onChange={(on) => set({ maintenance: on })}
                />
              </Row>
              {closing ? (
                <Field
                  label="What people see"
                  placeholder="Mindoviaa is being updated. Please come back soon."
                  initial={data.maintenanceMessage}
                  onChangeText={(v) => set({ maintenanceMessage: v })}
                  maxLength={300}
                  multiline
                />
              ) : null}
            </Card>

            <Card lift={5} gap={12}>
              <T size={18} lh={23} w={800} heading>
                The app
              </T>
              <Field
                label="Oldest version allowed"
                placeholder="Every version"
                initial={data.minVersion}
                onChangeText={(v) => set({ minVersion: v.trim() })}
                keyboardType="numbers-and-punctuation"
                maxLength={20}
              />
              <Field
                label="Store link"
                placeholder="https://play.google.com/…"
                initial={data.storeUrl}
                onChangeText={(v) => set({ storeUrl: v.trim() })}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
              <Field
                label="Support email"
                placeholder="help@…"
                initial={data.supportEmail}
                onChangeText={(v) => set({ supportEmail: v.trim() })}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
              />
            </Card>
            {changed ? <Button title="Save" dark bg={c.yellow} off={action.busy} onPress={save} /> : null}

            <Card lift={5} gap={12}>
              <MenuRow icon="horn" bg={c.coral} title="Send an announcement" note="To everyone, under the bell" onPress={() => go('adminAnnounce')} />
              <MenuRow icon="clock" bg={c.blue} title="Activity" note="What admins have done" onPress={() => go('adminActivity')} />
            </Card>

            <Card lift={5} gap={12}>
              <T size={18} lh={23} w={800} heading>
                Admin team
              </T>
              {data.team.map((u, i) => (
                <Pressable key={u._id} accessibilityRole="button" accessibilityLabel={u.displayName} onPress={() => go('adminUser', { id: u._id })}>
                  <Row gap={12}>
                    <Avatar uri={u.avatar} name={u.displayName} size={42} bg={TINTS[i % TINTS.length]} />
                    <Col flex>
                      <T size={17} w={700} lines={1}>
                        {u.displayName}
                      </T>
                      <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                        {u.email} · since {day(u.createdAt)}
                      </T>
                    </Col>
                    {u._id === user?._id ? <Tag title="You" bg={c.yellow} /> : null}
                  </Row>
                </Pressable>
              ))}
              <MenuRow icon="plus" title="Add an admin" note="Open their account in Users" onPress={() => go('adminUsers')} />
            </Card>
          </>
        )}
      </Body>
    </Screen>
  );
}
