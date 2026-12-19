import { useState } from 'react';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { plural } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Button, Card, Col, Field, go, Press, Row, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

import { AddRow, can, Quiet, type Space } from './shared';

type ClassRow = { _id: string; name: string; section: string; teacher: { displayName: string } | null; students: number; mine: boolean };

/** Staff see every class and can open new ones. A student sees the classes they are in. */
export function Classes({ space }: { space: Space }) {
  const { data, error, reload } = useLoad<ClassRow[]>(`/classes?institutionId=${space._id}`);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [section, setSection] = useState('');
  const { busy, error: problem, run } = useAction();
  const { staff } = can(space);
  const create = () =>
    run(async () => {
      const made = (await api.post('/classes', { institutionId: space._id, name, section })).data.data;
      setName('');
      setSection('');
      setAdding(false);
      go('classDetail', { id: made._id });
    });
  if (!data) return <Waiting error={error} retry={reload} />;
  return (
    <>
      {!staff ? null : adding ? (
        <Card lift={4} gap={10}>
          <Field label="Class name" value={name} onChangeText={setName} maxLength={80} autoFocus />
          <Field
            label="When it meets, if fixed"
            value={section}
            onChangeText={setSection}
            maxLength={80}
            placeholder="For example: Mon Wed Fri, 10 am"
          />
          <Note bad text={problem} />
          <Row gap={10}>
            <Button title="Cancel" height={42} flex onPress={() => setAdding(false)} />
            <Button title={busy ? 'Opening…' : 'Open class'} icon="check" bg={c.green} height={42} flex off={busy || !name.trim()} onPress={create} />
          </Row>
        </Card>
      ) : (
        <AddRow title="New class" onPress={() => setAdding(true)} />
      )}
      {data.length === 0 ? (
        <Quiet text={space.myRole === 'Student' ? 'You are not in a class yet. Your teacher adds you.' : 'No classes yet.'} />
      ) : null}
      {data.map((k, i) => (
        <Press key={k._id} onPress={() => go('classDetail', { id: k._id })}>
          <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Tile size={46} bg={TINTS[i % TINTS.length]}>
              <Icon name="grad" />
            </Tile>
            <Col flex>
              <T size={17} w={700} lines={1}>
                {k.name}
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                {[k.mine ? 'You teach it' : k.teacher?.displayName, plural(k.students, 'student'), k.section].filter(Boolean).join(' · ')}
              </T>
            </Col>
            <Icon name="chevron" size={20} stroke={2.5} />
          </Card>
        </Press>
      ))}
    </>
  );
}
