import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';

import api from '@/services/api';
import { Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { plural } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { RadioCards } from '@/ui/inputs';
import { Button, Card, Col, Field, go, Link, Press, Row, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

import { AddRow, can, Quiet, type Space } from './shared';

type ClassRow = {
  _id: string;
  name: string;
  section: string;
  teacher: { displayName: string } | null;
  students: number;
  mine: boolean;
  teaches: string[];
  /** For a student: whether they are in it, and how one gets in. */
  joined?: boolean;
  joining: 'closed' | 'code' | 'open';
};

/**
 * Staff see every class, and those allowed open new ones. A student sees their classes first, then the others:
 * an open one is joined here, one with a code through "I have a class code".
 */
export function Classes({ space, adding: controlledAdding, setAdding: controlledSetAdding }: { space: Space; adding?: boolean; setAdding?: (v: boolean) => void }) {
  const { data, error, reload } = useLoad<ClassRow[]>(`/classes?institutionId=${space._id}`);
  const [localAdding, setLocalAdding] = useState(false);
  const adding = controlledAdding ?? localAdding;
  const setAdding = controlledSetAdding ?? setLocalAdding;
  const [name, setName] = useState('');
  const [section, setSection] = useState('');
  const [attendanceBy, setAttendanceBy] = useState<'class' | 'subject'>('class');
  const { busy, error: problem, run } = useAction();
  const { student, may } = can(space);
  const staff = may('classes.create');
  const join = useAction();
  const joinOpen = (id: string) =>
    join.run(async () => {
      await api.post(`/classes/${id}/join`);
      go('classDetail', { id });
    });
  const create = () =>
    run(async () => {
      const made = (await api.post('/classes', { institutionId: space._id, name, section, attendanceBy })).data.data;
      setName('');
      setSection('');
      setAttendanceBy('class');
      setAdding(false);
      go('classDetail', { id: made._id });
    });
  if (!data) return <Waiting error={error} retry={reload} />;
  return (
    <>
      {staff && data.length === 0 ? <AddRow title="New class" onPress={() => setAdding(true)} /> : null}
      <Modal
        visible={!!staff && adding}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => (busy ? undefined : setAdding(false))}
      >
        <Pressable
          accessible={false}
          style={{ flex: 1, backgroundColor: 'rgba(26,26,26,0.45)', justifyContent: 'center', padding: 20 }}
          onPress={() => (busy ? undefined : setAdding(false))}
        >
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%', maxWidth: 440, alignSelf: 'center', maxHeight: '90%' }}>
            <Pressable accessible={false}>
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Card lift={6} pad={[18, 18]} gap={12}>
                  <T size={20} lh={26} w={800} heading>
                    New class
                  </T>
                  <Field label="Class name" value={name} onChangeText={setName} maxLength={80} autoFocus />
                  <Field
                    label="When it meets, if fixed"
                    value={section}
                    onChangeText={setSection}
                    maxLength={80}
                    placeholder="For example: Mon Wed Fri, 10 am"
                  />
                  <Col gap={6}>
                    <T size={14} lh={18} w={700}>
                      Attendance
                    </T>
                    <RadioCards
                      label="Attendance mode"
                      initial={attendanceBy === 'subject' ? 1 : 0}
                      onChange={(i) => setAttendanceBy(i === 1 ? 'subject' : 'class')}
                      items={[
                        { icon: 'people', title: 'Complete class', note: 'One attendance sheet for the entire class' },
                        { icon: 'book', title: 'Per subject', note: 'Each subject maintains its own attendance' },
                      ]}
                    />
                  </Col>
                  <Note bad text={problem} />
                  <Row gap={10}>
                    <Button title="Cancel" height={44} flex off={busy} onPress={() => setAdding(false)} />
                    <Button title={busy ? 'Opening…' : 'Open class'} icon="check" bg={c.green} height={44} flex off={busy || !name.trim()} onPress={create} />
                  </Row>
                </Card>
              </ScrollView>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
      {student ? <Link title="I have a class code" onPress={() => go('joinCode')} style={{ alignSelf: 'flex-start' }} /> : null}
      <Note bad text={join.error} />
      {data.length === 0 ? <Quiet text={student ? 'You are not in a class yet.' : 'No classes yet.'} /> : null}
      <Grid min={380}>
        {[...data.filter((k) => k.joined !== false), ...data.filter((k) => k.joined === false)].map((k, i) => {
          const card = (
            <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Tile size={46} bg={TINTS[i % TINTS.length]}>
                <Icon name="grad" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  {k.name}
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  {[
                    k.mine ? 'You teach it' : k.teaches.length ? `You teach ${k.teaches.join(', ')}` : k.teacher?.displayName,
                    plural(k.students, 'student'),
                    k.section,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </T>
              </Col>
              {k.joined !== false ? (
                <Icon name="chevron" size={20} stroke={2.5} />
              ) : k.joining === 'open' ? (
                <Button title="Join" bg={c.green} height={40} off={join.busy} onPress={() => joinOpen(k._id)} />
              ) : k.joining === 'code' ? (
                <Tag title="With a code" />
              ) : (
                <Icon name="lock" size={20} stroke={2.5} color={c.soft} />
              )}
            </Card>
          );
          // A class the student is not in cannot be opened; its Join button is the only thing to press.
          return k.joined === false ? (
            <View key={k._id}>{card}</View>
          ) : (
            <Press key={k._id} onPress={() => go('classDetail', { id: k._id })}>
              {card}
            </Press>
          );
        })}
      </Grid>
    </>
  );
}
