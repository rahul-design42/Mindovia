import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { day, type Institution, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { swap } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Footer, go, Header, Link, replace, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { Heading, PeopleGrid, type PersonCardData } from '@/ui/space/shared';
import { c } from '@/ui/theme';

type Page = Institution & {
  director: string;
  stats: { students: number; teachers: number; classes: number };
  people: PersonCardData[];
  classes: { _id: string; name: string; section: string; joining: 'closed' | 'code' | 'open'; teacher: string }[];
  my:
    | { state: 'member'; role: string; title: string; since: string; owner: boolean }
    | { state: 'requested'; role: string; since: string; waitingFor: string[] }
    | { state: 'none'; canJoin: boolean; problem: string; role: string | null; instant: boolean; className: string; alsoAsks: string[] };
};

/**
 * Design 33: an institution's own page. Someone who found it, or holds a code, reads it and decides whether to join;
 * someone waiting sees who still has to answer; a member opens it as "About" (param inside) and can leave from here.
 */
export default function InstitutionPageScreen() {
  const { id, code, inside } = useLocalSearchParams<{ id?: string; code?: string; inside?: string }>();
  const { user } = useAuth();
  const { data, error, reload } = useLoad<Page>(id ? `/institutions/${id}/profile${code ? `?code=${code}` : ''}` : null);
  const [leaving, setLeaving] = useState(false);
  const { busy, error: problem, run } = useAction();
  const my = data?.my;

  const join = () =>
    run(async () => {
      const res = (await api.post('/institutions/join', code ? { joinCode: code } : { institutionId: id })).data.data;
      if (res.state === 'member') swap('space', { id: res.institutionId });
      else await reload();
    });
  const cancel = () =>
    run(async () => {
      await api.delete('/institutions/join-request', { params: { institutionId: id } });
      replace('learn');
    });
  const leave = async () => {
    const ok = await run(() => api.delete(`/institutions/${id}/members/${user?._id}`));
    setLeaving(false);
    if (ok) replace('learn');
  };
  const contact = data
    ? ([
        ['Email', data.email],
        ['Phone', data.phone],
        ['Website', data.website],
        ['Address', data.address],
      ].filter((x) => x[1]) as [string, string][])
    : [];

  return (
    <Screen>
      <Header title={inside ? 'About' : 'Institution'} />
      <Body gap={16}>
        {!data || !my ? (
          <Waiting error={id ? error : 'Find an institution from the Learn tab.'} retry={reload} />
        ) : (
          <>
            {data.banner ? (
              <Image
                source={{ uri: data.banner }}
                accessibilityIgnoresInvertColors
                style={{ height: 130, borderRadius: 20, borderWidth: 2.5, borderColor: c.ink }}
              />
            ) : null}
            <Card pad={16} lift={5} gap={14}>
              <Row gap={14} style={{ alignItems: 'flex-start' }}>
                <Avatar uri={data.logo} name={data.name} size={64} bg={c.yellow} square />
                <Col gap={2} flex>
                  <T size={21} lh={26} w={800}>
                    {data.name}
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft}>
                    {[data.institutionType, data.city].filter(Boolean).join(' · ')}
                  </T>
                </Col>
              </Row>
              <Row gap={10}>
                {(
                  [
                    ['Students', data.stats.students, c.blue],
                    ['Teachers', data.stats.teachers, c.green],
                    ['Classes', data.stats.classes, c.purple],
                  ] as const
                ).map(([title, count, bg]) => (
                  <Card key={title} bg={bg} pad={[6, 10]} radius={14} flex>
                    <T size={20} lh={25} w={800}>
                      {count}
                    </T>
                    <T size={12} lh={16} w={700} lines={1}>
                      {title}
                    </T>
                  </Card>
                ))}
              </Row>
              {my.state === 'requested' ? (
                <Tag title="WAITING FOR APPROVAL" bg={c.yellow} rotate={-2} spaced style={{ alignSelf: 'flex-start' }} />
              ) : null}
              {my.state === 'requested' ? (
                <T size={14} lh={19} w={600} color={c.soft}>
                  {`Asked on ${day(my.since)}, as a ${my.role.toLowerCase()}`}
                  {my.waitingFor.length ? ` · still to answer: ${my.waitingFor.join(', ')}` : ''}
                </T>
              ) : null}
              {my.state === 'member' && inside ? (
                <T size={14} lh={19} w={600} color={c.soft}>
                  {`You are ${/^[aeiou]/i.test(my.title) ? 'an' : 'a'} ${my.title.toLowerCase()} here since ${day(my.since)}`}
                </T>
              ) : null}
            </Card>
            {data.description ? (
              <Card lift={4} gap={8}>
                <T size={17} w={800}>
                  About
                </T>
                <T size={15} lh={22} w={600}>
                  {data.description}
                </T>
              </Card>
            ) : null}
            {data.director ? (
              <Row gap={12}>
                <Tile size={46} bg={c.purple}>
                  <Icon name="person" />
                </Tile>
                <Col flex>
                  <T size={17} w={700} lines={1}>
                    {data.director}
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft}>
                    Head of the institution
                  </T>
                </Col>
              </Row>
            ) : null}
            {data.people.length ? (
              <>
                <Heading title="Who teaches here" />
                <PeopleGrid people={data.people} />
              </>
            ) : null}
            {data.classes.length ? (
              <>
                <Heading title="Classes" />
                <Card lift={4} gap={12}>
                  {data.classes.map((k) => (
                    <Row key={k._id} gap={10}>
                      <Col flex>
                        <T size={16} w={700} lines={1}>
                          {k.name}
                        </T>
                        {k.teacher || k.section ? (
                          <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                            {[k.teacher, k.section].filter(Boolean).join(' · ')}
                          </T>
                        ) : null}
                      </Col>
                      {k.joining === 'open' ? <Tag title="Open" bg={c.green} /> : k.joining === 'code' ? <Tag title="With a code" /> : null}
                    </Row>
                  ))}
                </Card>
              </>
            ) : null}
            {contact.length ? (
              <Card lift={4} gap={8}>
                <T size={17} w={800}>
                  Contact
                </T>
                {contact.map(([label, value]) => (
                  <Row key={label} gap={10} style={{ alignItems: 'flex-start' }}>
                    <T size={14} lh={20} w={700} color={c.soft} style={{ width: 70 }}>
                      {label}
                    </T>
                    <T size={15} lh={20} w={600} style={{ flex: 1 }}>
                      {value}
                    </T>
                  </Row>
                ))}
              </Card>
            ) : null}
            {my.state === 'none' && my.canJoin && (my.className || my.alsoAsks.length || my.role === 'Teacher') ? (
              <Note
                text={
                  my.alsoAsks.length
                    ? `You already teach at ${my.alsoAsks.join(' and ')}, so ${my.alsoAsks.length > 1 ? 'they have' : 'it has'} to agree as well.`
                    : my.instant
                      ? `You get in right away${my.className ? `, into ${my.className}` : ''}, as a ${my.role?.toLowerCase()}.`
                      : `You ask to join as a ${my.role?.toLowerCase()}${my.className ? `, in ${my.className}` : ''}. An admin answers.`
                }
              />
            ) : null}
            <Note bad text={problem || (my.state === 'none' ? my.problem : '')} />
            {!(my.state === 'member' && my.owner) && !['Institution Admin', 'Platform Admin'].includes(user?.globalRole ?? '') ? (
              <View style={{ alignItems: 'center', gap: 14 }}>
                {my.state === 'member' && inside ? <Link title="Leave this institution" onPress={() => setLeaving(true)} /> : null}
                <Link title="Report this institution" onPress={() => go('report', { kind: 'institution', id: id!, name: data!.name })} />
              </View>
            ) : null}
          </>
        )}
      </Body>
      {my && !(my.state === 'member' && inside) && !(my.state === 'none' && !my.canJoin) ? (
        <Footer>
          {my.state === 'member' ? (
            <Button title="Open" dark arrow flex onPress={() => swap('space', { id: id! })} />
          ) : my.state === 'requested' ? (
            <Button title={busy ? 'Please wait…' : 'Cancel my request'} flex off={busy} onPress={cancel} />
          ) : (
            <Button title={busy ? 'Please wait…' : my.instant ? 'Join' : 'Ask to join'} dark arrow flex off={busy} onPress={join} />
          )}
        </Footer>
      ) : null}
      <Confirm
        open={leaving}
        title={`Leave ${data?.name ?? 'this institution'}?`}
        text="You leave its classes too."
        yes={busy ? 'Leaving…' : 'Leave'}
        bad
        busy={busy}
        onYes={leave}
        onNo={() => setLeaving(false)}
      />
    </Screen>
  );
}
