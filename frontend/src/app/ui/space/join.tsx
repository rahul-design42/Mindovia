import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import api, { errorText } from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { plural } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { CodeInput } from '@/ui/inputs';
import { Body, Button, Card, Col, Field, go, Header, Press, Row, Screen, T, Tag } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { R } from '@/ui/routes';
import { AddRow, Heading, Quiet } from '@/ui/space/shared';
import { c } from '@/ui/theme';

type Listed = { _id: string; name: string; logo?: string; institutionType: string; city: string; students: number; state: 'none' | 'requested' };
/** Join codes of institutions and classes have this many letters and numbers. */
const CODE_LENGTH = 8;
type Found = { institutionId: string; institutionName: string; logo?: string; className: string; member: boolean };

/**
 * Design 31: Join an institution. Public institutions are listed and can be searched; a private one, or a class,
 * is reached with its code. Either way the next screen is the institution's own page, where the person decides.
 */
export default function JoinScreen() {
  const [typed, setTyped] = useState('');
  const [q, setQ] = useState('');
  const [coding, setCoding] = useState(false);
  const [code, setCode] = useState('');
  const [result, setResult] = useState<{ code: string; found?: Found; problem?: string }>();
  const list = useLoad<Listed[]>(`/institutions/discover?q=${encodeURIComponent(q)}`);
  const { busy, error, run } = useAction();

  // Search a moment after the typing stops.
  useEffect(() => {
    const wait = setTimeout(() => setQ(typed.trim()), 350);
    return () => clearTimeout(wait);
  }, [typed]);

  useEffect(() => {
    if (code.length < CODE_LENGTH) return;
    let old = false;
    api
      .get('/institutions/join-info', { params: { code } })
      .then((r) => {
        if (old) return;
        const found: Found = r.data.data;
        // Already in the institution: the code is for a class there, joined below. Otherwise on to its page.
        if (found.member) setResult({ code, found });
        else go('institutionStatus', { id: found.institutionId, code });
      })
      .catch((e) => !old && setResult({ code, problem: errorText(e) }));
    return () => {
      old = true;
    };
  }, [code]);
  const current = result?.code === code ? result : undefined;
  const joinClass = () =>
    run(async () => {
      const { data } = (await api.post('/institutions/join', { joinCode: code })).data;
      router.replace({ pathname: R.classDetail, params: { id: data.classId } } as Href);
    });

  return (
    <Screen>
      <Header title="Join an institution" />
      <Body gap={14}>
        <Field icon="search" placeholder="Search by name or city" value={typed} onChangeText={setTyped} autoCapitalize="none" />
        {coding ? (
          <Card lift={4} gap={12}>
            <T size={17} w={800}>
              Code of an institution or a class
            </T>
            <CodeInput label="Join code" length={CODE_LENGTH} onChange={setCode} />
            {code.length === CODE_LENGTH && !current ? <Quiet text="Looking…" /> : null}
            <Note bad text={error || current?.problem || ''} />
            {current?.found ? (
              <Row gap={12}>
                <Avatar uri={current.found.logo} name={current.found.institutionName} size={46} bg={c.purple} square />
                <Col flex>
                  <T size={17} w={700} lines={1}>
                    {current.found.className}
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                    {current.found.institutionName}
                  </T>
                </Col>
                <Button title={busy ? 'Joining…' : 'Join class'} icon="check" bg={c.green} height={42} off={busy} onPress={joinClass} />
              </Row>
            ) : null}
          </Card>
        ) : (
          <AddRow title="I have a code" onPress={() => setCoding(true)} />
        )}
        <Heading title="Open to everyone" />
        {!list.data ? <Waiting error={list.error} retry={list.reload} /> : null}
        {list.data?.length === 0 ? <Quiet text={q ? 'No institution matches.' : 'None yet.'} /> : null}
        {list.data?.map((x, i) => (
          <Press key={x._id} onPress={() => go('institutionStatus', { id: x._id })}>
            <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Avatar uri={x.logo} name={x.name} size={46} bg={TINTS[i % TINTS.length]} square />
              <Col flex>
                <T size={17} w={700} lines={1}>
                  {x.name}
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  {[x.institutionType, x.city, plural(x.students, 'student')].filter(Boolean).join(' · ')}
                </T>
              </Col>
              {x.state === 'requested' ? <Tag title="Pending" bg={c.yellow} /> : <Icon name="chevron" size={20} stroke={2.5} />}
            </Card>
          </Press>
        ))}
      </Body>
    </Screen>
  );
}
