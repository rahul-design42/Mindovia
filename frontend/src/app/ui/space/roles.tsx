import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { plural } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { CheckLine } from '@/ui/inputs';
import { Body, Button, Card, Col, Field, Footer, Header, IconButton, Press, Screen, T, Tile } from '@/ui/kit';
import { AddRow, Heading, Quiet } from '@/ui/space/shared';
import { c } from '@/ui/theme';

type Permission = { key: string; name: string; group: string };
type Role = { _id: string; name: string; permissions: string[]; members: number };
type Roles = { permissions: Permission[]; teacher: { permissions: string[]; members: number }; roles: Role[] };

/**
 * Roles of an institution. The owner may do everything. "Teacher" is what every teacher may do;
 * a role made here is a different set of permissions, given to teachers one by one from the person's card.
 */
export default function RolesScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<Roles>(id ? `/institutions/${id}/roles` : null);
  // 'teacher', 'new', or the id of a role being changed.
  const [editing, setEditing] = useState('');
  if (data && editing) {
    const role = data.roles.find((r) => r._id === editing);
    return (
      <Screen>
        <Editor
          key={editing}
          institution={id!}
          all={data.permissions}
          which={editing}
          name={editing === 'teacher' ? 'Teacher' : (role?.name ?? '')}
          held={editing === 'teacher' ? data.teacher.permissions : (role?.permissions ?? [])}
          done={() => reload().then(() => setEditing(''))}
          cancel={() => setEditing('')}
        />
      </Screen>
    );
  }
  const row = (key: string, name: string, note: string, bg: string) => (
    <Press key={key} onPress={() => setEditing(key)}>
      <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Tile size={46} bg={bg}>
          <Icon name={key === 'teacher' ? 'person' : 'key'} />
        </Tile>
        <Col flex>
          <T size={17} w={700} lines={1}>
            {name}
          </T>
          <T size={14} lh={18} w={600} color={c.soft} lines={1}>
            {note}
          </T>
        </Col>
        <Icon name="chevron" size={20} stroke={2.5} />
      </Card>
    </Press>
  );
  const count = (n: number, of: number) => `${plural(n, 'teacher')} · ${n === 0 && of === 0 ? 'nothing allowed' : `${of} allowed`}`;
  return (
    <Screen>
      <Header title="Roles" />
      <Body>
        {!data ? (
          <Waiting error={id ? error : 'Open an institution from the Learn tab.'} retry={reload} />
        ) : (
          <>
            <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Tile size={46} bg={c.yellow}>
                <Icon name="shield" />
              </Tile>
              <Col flex>
                <T size={17} w={700}>
                  Owner
                </T>
                <T size={14} lh={18} w={600} color={c.soft}>
                  Everything
                </T>
              </Col>
            </Card>
            {row('teacher', 'Teacher', count(data.teacher.members, data.teacher.permissions.length), c.green)}
            <Heading title="Your own roles" />
            {data.roles.length === 0 ? <Quiet text="None yet." /> : null}
            {data.roles.map((r) => row(r._id, r.name, count(r.members, r.permissions.length), c.purple))}
            <AddRow title="New role" onPress={() => setEditing('new')} />
          </>
        )}
      </Body>
    </Screen>
  );
}

function Editor({
  institution,
  all,
  which,
  name: startName,
  held,
  done,
  cancel,
}: {
  institution: string;
  all: Permission[];
  which: string;
  name: string;
  held: string[];
  done: () => void;
  cancel: () => void;
}) {
  const [name, setName] = useState(startName);
  const [on, setOn] = useState<string[]>(held);
  const [sure, setSure] = useState(false);
  const { busy, error, run } = useAction();
  const builtIn = which === 'teacher';
  const groups = [...new Set(all.map((p) => p.group))];
  const save = () =>
    run(async () => {
      const body = { name, permissions: on };
      if (which === 'new') await api.post(`/institutions/${institution}/roles`, body);
      else await api.put(`/institutions/${institution}/roles/${which}`, body);
      done();
    });
  return (
    <>
      <Header
        title={builtIn ? 'Teacher' : which === 'new' ? 'New role' : 'Edit role'}
        onBack={cancel}
        right={builtIn || which === 'new' ? undefined : <IconButton icon="trash" label="Remove role" onPress={() => setSure(true)} />}
      />
      <Body>
        {builtIn ? null : <Field label="Name of the role" value={name} onChangeText={setName} maxLength={40} autoFocus={which === 'new'} />}
        {groups.map((g) => (
          <Col key={g} gap={6}>
            <Heading title={g} />
            <Card lift={4} gap={2}>
              {all
                .filter((p) => p.group === g)
                .map((p) => (
                  <CheckLine
                    key={p.key}
                    title={p.name}
                    on={on.includes(p.key)}
                    onChange={(yes) => setOn(yes ? [...on, p.key] : on.filter((k) => k !== p.key))}
                  />
                ))}
            </Card>
          </Col>
        ))}
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button title={busy ? 'Saving…' : 'Save'} dark iconRight="check" flex off={busy || (!builtIn && name.trim().length < 2)} onPress={save} />
      </Footer>
      <Confirm
        open={sure}
        title={`Remove ${startName}?`}
        text="Teachers who have it become plain teachers."
        yes={busy ? 'Removing…' : 'Remove'}
        bad
        busy={busy}
        onYes={async () => {
          const ok = await run(() => api.delete(`/institutions/${institution}/roles/${which}`));
          setSure(false);
          if (ok) done();
        }}
        onNo={() => setSure(false)}
      />
    </>
  );
}
