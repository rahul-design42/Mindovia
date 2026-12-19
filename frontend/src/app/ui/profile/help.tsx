import { useState } from 'react';
import { Linking } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { API_URL } from '@/services/api';
import { openLink } from '@/ui/files';
import { useAppStatus } from '@/ui/gate';
import { Icon } from '@/ui/icons';
import { Body, Col, Header, MenuRow, Press, Screen, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** The server's own address, where the public pages live. */
const SITE = API_URL.replace(/\/api\/?$/, '');

// The first two are for people who join an institution; an institution account gets its own.
const JOINING = [
  [
    'How do I join my class or institution?',
    'Ask your teacher or the admin for the 8-character join code. Then open Learn and tap “Join with a code”.',
  ],
  [
    'My join code does not work',
    'Codes stop working when the admin makes a new one, and they do not work until Mindovia has approved the institution. Ask the admin to check the code.',
  ],
];
const RUNNING = [
  [
    'How do people join my institution?',
    'Give students the student code and teachers the teacher code. Both are in Institution, under the gear. Students and teachers type the code in their Learn tab.',
  ],
  ['A join code got out. What now?', 'Open Institution, tap the gear and make a new code. The old one stops working at once.'],
  ['How do I put students in a class?', 'Open Institution, then Classes. Open the class and tap “Add or remove”.'],
];
const QUESTIONS = [
  ['I did not get the email code', 'Look in your spam folder and check the address for typing mistakes. You can ask for a new code after a minute.'],
  ['How do I restore a deleted account?', 'Sign in with the same email and password before the waiting period ends, then tap “Restore my account”.'],
  ['Who can see my email address?', 'You, the admins of institutions you join or ask to join, and the Mindovia platform admin.'],
];

/** Design 54: Help */
export default function HelpScreen() {
  const [open, setOpen] = useState(-1);
  const { user } = useAuth();
  const status = useAppStatus();
  const questions = [...(user?.globalRole === 'Institution Admin' ? RUNNING : JOINING), ...QUESTIONS];
  return (
    <Screen>
      <Header title="Help" />
      <Body gap={13}>
        {questions.map(([question, answer], i) => (
          <Press key={question} gap={8} onPress={() => setOpen(open === i ? -1 : i)} accessibilityState={{ expanded: open === i }}>
            <Col gap={12} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
              <Tile size={40} bg={c.yellow}>
                <Icon name="info" />
              </Tile>
              <T size={17} w={700} style={{ flex: 1 }}>
                {question}
              </T>
              <Icon name={open === i ? 'down' : 'chevron'} size={20} stroke={2.5} />
            </Col>
            {open === i ? (
              <T size={15} lh={21} w={600} color={c.soft} style={{ paddingLeft: 52 }}>
                {answer}
              </T>
            ) : null}
          </Press>
        ))}
        <Col gap={10} style={{ marginTop: 8 }}>
          {status?.supportEmail ? (
            <MenuRow
              icon="mail"
              bg={c.blue}
              title="Write to us"
              note={status.supportEmail}
              onPress={() => void Linking.openURL(`mailto:${status.supportEmail}`)}
            />
          ) : null}
          <MenuRow icon="lock" bg={c.green} title="Privacy policy" onPress={() => openLink(`${SITE}/privacy`)} />
          <MenuRow icon="file" bg={c.purple} title="Terms of use" onPress={() => openLink(`${SITE}/terms`)} />
        </Col>
      </Body>
    </Screen>
  );
}
