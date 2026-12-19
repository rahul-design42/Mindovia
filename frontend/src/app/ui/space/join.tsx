import { useEffect, useState } from 'react';

import api, { errorText } from '@/services/api';
import { Note, useAction } from '@/ui/data';
import { Icon } from '@/ui/icons';
import { CodeInput } from '@/ui/inputs';
import { Body, Button, Card, Col, Footer, Header, Row, Screen, T } from '@/ui/kit';
import { R } from '@/ui/routes';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';
import { router, type Href } from 'expo-router';

type Found = {
  institutionId: string;
  institutionName: string;
  logo?: string;
  institutionType: string;
  role: string;
  instant: boolean;
  members: number;
  alsoAsks: string[];
};

/** Design 31: Join with a code */
export default function JoinCodeScreen() {
  const [code, setCode] = useState('');
  const [result, setResult] = useState<{ code: string; found?: Found; problem?: string }>();
  const { busy, error, run } = useAction();

  useEffect(() => {
    if (code.length < 6) return;
    let old = false;
    api
      .get('/institutions/join-info', { params: { code } })
      .then((r) => !old && setResult({ code, found: r.data.data }))
      .catch((e) => !old && setResult({ code, problem: errorText(e) }));
    return () => {
      old = true;
    };
  }, [code]);

  const current = result?.code === code ? result : undefined;
  const found = current?.found;
  const join = () =>
    run(async () => {
      const { data } = (await api.post('/institutions/join', { joinCode: code })).data;
      const pathname = data.state === 'member' ? R.space : R.institutionStatus;
      router.replace({ pathname, params: { id: data.institutionId } } as Href);
    });

  return (
    <Screen>
      <Header title="Join with a code" />
      <Body top={24} gap={18}>
        <T size={28} lh={34} w={800}>
          Type the code you were given
        </T>
        <CodeInput label="Join code" onChange={setCode} />
        {code.length === 6 && !current ? (
          <T size={14} lh={18} w={600} color={c.soft}>
            Looking…
          </T>
        ) : null}
        <Note bad text={error || current?.problem || ''} />
        {found ? (
          <>
            <Row gap={6}>
              <Icon name="check" size={18} stroke={3} />
              <T size={14} lh={18} w={600}>
                Code found
              </T>
            </Row>
            <Card bg={c.green} pad={16} lift={5}>
              <Row gap={14} style={{ alignItems: 'flex-start' }}>
                <Avatar uri={found.logo} name={found.institutionName} size={56} bg={c.purple} square />
                <Col gap={2} flex>
                  <T size={18} lh={24} w={800}>
                    {found.institutionName}
                  </T>
                  <T size={14} lh={18} w={600}>
                    {`${found.institutionType} · ${found.members} member${found.members === 1 ? '' : 's'}`}
                  </T>
                  <T size={14} lh={18} w={600}>
                    {`You join as a ${found.role.toLowerCase()}`}
                  </T>
                </Col>
              </Row>
            </Card>
            <Note
              text={
                found.instant
                  ? 'You get in right away.'
                  : found.alsoAsks.length
                    ? `You already teach at ${found.alsoAsks.join(' and ')}, so ${found.alsoAsks.length > 1 ? 'they have' : 'it has'} to agree as well. You get in when everyone says yes.`
                    : 'An admin approves each person here. You get in as soon as they say yes.'
              }
            />
          </>
        ) : null}
      </Body>
      <Footer>
        <Button title={busy ? 'Please wait…' : found?.instant ? 'Join' : 'Send join request'} dark arrow flex off={busy || !found} onPress={join} />
      </Footer>
    </Screen>
  );
}
