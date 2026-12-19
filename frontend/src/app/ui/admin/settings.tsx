import { useAuth } from '@/context/AuthContext';
import { day, TINTS, useLoad, Waiting } from '@/ui/data';
import { Icon } from '@/ui/icons';
import { Body, Card, Col, Header, MenuRow, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

type Admins = {
  users: {
    _id: string;
    displayName: string;
    avatar?: string;
    email: string;
    createdAt: string;
  }[];
};

/** Rules the server applies today. They are fixed in the code, so they are shown, not edited. */
const RULES = [
  ['shield', 'New institutions', 'A platform admin approves each one before its join codes work'],
  ['mail', 'Email check', 'Every account confirms its email with a code'],
  ['trash', 'Account deletion', 'Waits 7 days, or 30 for institution owners and platform admins'],
] as const;

const LATER = [
  ['horn', 'Announcements', 'Send a message to everyone on the platform'],
  ['flag', 'Reports and blocking', 'Review reported people and content, suspend accounts'],
  ['alert', 'Error reports', 'See what went wrong on people’s phones'],
] as const;

/** Design 58: Platform settings */
export default function AdminSettingsScreen() {
  const { user } = useAuth();
  const { data, error, reload } = useLoad<Admins>(`/users/admin/all?role=${encodeURIComponent('Platform Admin')}`);
  return (
    <Screen>
      <Header title="Platform settings" />
      <Body gap={16}>
        <Card lift={5} gap={12}>
          <T size={19} lh={24} w={800} heading>
            Admin team
          </T>
          {!data ? <Waiting error={error} retry={reload} /> : null}
          {data?.users.map((u, i) => (
            <Row key={u._id} gap={12}>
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
          ))}
        </Card>

        <Card lift={5} gap={12}>
          <T size={19} lh={24} w={800} heading>
            Platform rules
          </T>
          {RULES.map(([icon, title, note]) => (
            <Row key={title} gap={12} style={{ alignItems: 'flex-start' }}>
              <Tile size={42} bg={c.blue}>
                <Icon name={icon} />
              </Tile>
              <Col flex>
                <T size={17} w={700}>
                  {title}
                </T>
                <T size={14} lh={19} w={600} color={c.soft}>
                  {note}
                </T>
              </Col>
            </Row>
          ))}
        </Card>

        <Card lift={5} gap={12}>
          <T size={19} lh={24} w={800} heading>
            Coming later
          </T>
          {LATER.map(([icon, title, note]) => (
            <MenuRow key={title} icon={icon} title={title} note={note} tag="Soon" tagBg={c.line} />
          ))}
        </Card>
      </Body>
    </Screen>
  );
}
