import { useState } from 'react';
import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Col, Footer, go, Header, Press, Row, Screen, T, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

const ROLES = [
  { key: 'student', title: 'Student', note: 'Practise exams, join classes', icon: 'grad', bg: c.blue },
  { key: 'teacher', title: 'Teacher', note: 'Run classes, set exams and homework', icon: 'book', bg: c.green },
  { key: 'institution', title: 'Institution', note: 'Manage a coaching centre or school', icon: 'building', bg: c.purple },
] as const;

/** Design 3: Sign up */
export default function SignUpScreen() {
  const [role, setRole] = useState<string>('student');
  return (
    <Screen>
      <Header title="Create account" subtitle="Step 1 of 3 · Who are you?" />
      <Row gap={6} style={{ marginTop: 12, marginRight: 24, marginLeft: 20 }}>
        <View
          style={{
            flex: 1,
            minWidth: 0,
            height: 10,
            borderRadius: 5,
            borderWidth: 2,
            borderColor: c.ink,
            backgroundColor: c.pink,
          }}
        />
        <View
          style={{
            flex: 1,
            minWidth: 0,
            height: 10,
            borderRadius: 5,
            borderWidth: 2,
            borderColor: c.ink,
            backgroundColor: c.white,
          }}
        />
        <View
          style={{
            flex: 1,
            minWidth: 0,
            height: 10,
            borderRadius: 5,
            borderWidth: 2,
            borderColor: c.ink,
            backgroundColor: c.white,
          }}
        />
      </Row>
      <Body top={22} gap={16} right={26}>
        <T size={30} lh={36} w={800}>
          I am a…
        </T>
        {ROLES.map((r) => {
          const on = r.key === role;
          return (
            <Press
              key={r.key}
              row
              gap={12}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => setRole(r.key)}
              style={{
                paddingVertical: 14,
                paddingHorizontal: 16,
                borderRadius: 20,
                backgroundColor: r.bg,
                borderWidth: 2.5,
                borderColor: c.ink,
                ...shadow(on ? 6 : 3),
              }}
            >
              <Tile size={46}>
                <Icon name={r.icon} />
              </Tile>
              <Col flex>
                <T size={19} lh={24} w={800}>
                  {r.title}
                </T>
                <T size={14} lh={18} w={600}>
                  {r.note}
                </T>
              </Col>
              <Tile size={28} bg={on ? c.ink : c.white} radius={14}>
                {on ? <Icon name="check" size={16} stroke={3.5} color={c.white} /> : null}
              </Tile>
            </Press>
          );
        })}
        <T size={14} lh={18} w={600} color={c.soft}>
          Next: your account details, then your exam goal. Students can also join institutions later with a code.
        </T>
      </Body>
      <Footer>
        <Button title="Next: your details" dark arrow flex onPress={() => go('verifyEmail', { role })} />
      </Footer>
    </Screen>
  );
}
