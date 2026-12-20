import * as Device from 'expo-device';
import React from 'react';
import { Platform, View } from 'react-native';

import { Icon } from './icons';
import { Card, Row, T, Tile } from './kit';
import { c } from './theme';
import { usePageStyle } from './wide';

/** The sign-up in progress. Kept in memory only: after a restart, signing in continues it. */
export const pending: { verifyToken: string; email: string } = { verifyToken: '', email: '' };

export const deviceName = () =>
  Platform.OS === 'web' ? 'Web browser' : [Device.brand, Device.modelName].filter(Boolean).join(' ') || 'Phone';

export function Steps({ at, of }: { at: number; of: number }) {
  const page = usePageStyle();
  return (
    <View style={page ?? { marginRight: 24, marginLeft: 20 }}>
      <Row gap={6} style={{ marginTop: 12 }}>
        {Array.from({ length: of }, (_, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: 10,
              borderRadius: 5,
              borderWidth: 2,
              borderColor: c.ink,
              backgroundColor: i < at ? c.pink : c.white,
            }}
          />
        ))}
      </Row>
    </View>
  );
}

const rules = (password: string, again: string) => [
  { text: 'At least 8 characters', ok: password.length >= 8 },
  { text: 'Has letters and a number', ok: /[a-z]/i.test(password) && /[0-9]/.test(password) },
  { text: 'Both passwords match', ok: password.length > 0 && password === again },
];
export const passwordOk = (password: string, again: string) => rules(password, again).every((r) => r.ok);

export function PasswordRules({ password, again }: { password: string; again: string }) {
  return (
    <Card lift={4} gap={8}>
      {rules(password, again).map((r) => (
        <Row key={r.text} gap={10} accessible accessibilityLabel={`${r.text}: ${r.ok ? 'done' : 'not yet'}`}>
          <Tile size={24} bg={r.ok ? c.green : c.white}>
            {r.ok ? <Icon name="check" size={14} stroke={3.5} /> : null}
          </Tile>
          <T w={600} style={{ flexShrink: 1 }}>
            {r.text}
          </T>
        </Row>
      ))}
    </Card>
  );
}
