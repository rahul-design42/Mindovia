import { useLocalSearchParams } from 'expo-router';

import api from '@/services/api';
import { day, Empty, type Membership, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Body, Button, Card, Col, Footer, Header, replace, Row, Screen, T, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';

/** Design 33: Join request status */
export default function InstitutionStatusScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<Membership[]>('/institutions/memberships');
  const action = useAction();
  const m = data?.find((x) => x.institution._id === id);
  const cancel = () =>
    action.run(async () => {
      await api.delete('/institutions/join-request', { params: { institutionId: id } });
      replace('learn');
    });
  return (
    <Screen>
      <Header title="Institution" />
      <Body gap={16}>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : !m ? (
          <Empty
            icon="info"
            title="No open request"
            text="Your request was declined or cancelled."
            action="Back to Learn"
            onPress={() => replace('learn')}
          />
        ) : (
          <>
            <Card pad={16} lift={5} gap={12}>
              <Row gap={14} style={{ alignItems: 'flex-start' }}>
                <Avatar uri={m.institution.logo} name={m.institution.name} size={64} bg={c.purple} square />
                <Col gap={2} flex>
                  <T size={19} lh={24} w={800}>
                    {m.institution.name}
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft}>
                    {[m.institution.institutionType, m.institution.city].filter(Boolean).join(' · ')}
                  </T>
                </Col>
              </Row>
              <Tag
                title={m.state === 'member' ? 'YOU ARE IN' : 'WAITING FOR APPROVAL'}
                bg={m.state === 'member' ? c.green : c.yellow}
                rotate={-2}
                spaced
              />
              <T size={14} lh={18} w={600} color={c.soft}>
                {m.state === 'member' ? `Joined ${day(m.since)}` : `Asked on ${day(m.since)}, to join as a ${m.role.toLowerCase()}`}
              </T>
            </Card>
            {m.state === 'requested' && m.waitingFor?.length ? (
              <Card lift={4} gap={10}>
                <T size={17} w={800}>
                  Still to answer
                </T>
                {m.waitingFor.map((name) => (
                  <Row key={name} gap={10}>
                    <Avatar name={name} size={36} bg={c.yellow} square />
                    <T w={700} lines={1} style={{ flex: 1 }}>
                      {name}
                    </T>
                  </Row>
                ))}
              </Card>
            ) : null}
            {m.institution.description ? (
              <Card lift={4} gap={8}>
                <T size={17} w={800}>
                  About
                </T>
                <T size={15} lh={21}>
                  {m.institution.description}
                </T>
              </Card>
            ) : null}
            <Note bad text={action.error} />
          </>
        )}
      </Body>
      {m ? (
        <Footer>
          {m.state === 'member' ? (
            <Button title="Open it from Learn" dark arrow flex onPress={() => replace('learn')} />
          ) : (
            <Button title="Cancel my request" flex off={action.busy} onPress={cancel} />
          )}
        </Footer>
      ) : null}
    </Screen>
  );
}
