import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { KINDS, Note, SOLO, useAction } from '@/ui/data';
import { Body, Button, Card, Col, Field, Footer, Header, replace, Row, Screen, T, Tabs, Toggle } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 32: Create an institution */
export default function CreateInstitutionScreen() {
  // A teacher working alone gets the same kind of space, without the questions that only fit a staffed place.
  const solo = useLocalSearchParams<{ solo?: string }>().solo === '1';
  const [name, setName] = useState('');
  const [kind, setKind] = useState(0);
  const [city, setCity] = useState('');
  const [description, setDescription] = useState('');
  const [approveStudents, setApprove] = useState(true);
  const [teachersCanInvite, setInvite] = useState(true);
  const { busy, error, run } = useAction();
  const { user } = useAuth();
  const create = () =>
    run(async () => {
      const body = { name, institutionType: solo ? SOLO : KINDS[kind][1], city, description, approveStudents, teachersCanInvite };
      await api.post('/institutions', body);
      replace(user?.globalRole === 'Institution Admin' ? 'institutionHome' : 'learn');
    });
  return (
    <Screen>
      <Header title={solo ? 'Teach on your own' : 'New institution'} />
      <Body>
        <Field label={solo ? 'Name of your classes' : 'Name'} value={name} onChangeText={setName} maxLength={120} />
        {solo ? null : (
          <Col gap={6}>
            <T size={14} lh={18} w={700}>
              What kind of place is it?
            </T>
            <Tabs items={KINDS.map((k) => k[0])} onChange={setKind} />
          </Col>
        )}
        <Field label="City" value={city} onChangeText={setCity} maxLength={80} />
        <Field
          label="About it"
          value={description}
          onChangeText={setDescription}
          maxLength={1000}
          multiline
          boxStyle={{ height: 96, paddingVertical: 10 }}
        />
        <Card lift={4} gap={10}>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Approve students before they join</T>
              {solo ? null : (
                <T size={14} lh={18} w={600} color={c.soft}>
                  Teachers always need your approval
                </T>
              )}
            </Col>
            <Toggle label="Approve students before they join" initial={approveStudents} onChange={setApprove} />
          </Row>
          {solo ? null : (
            <Row gap={12} style={{ minHeight: 44 }}>
              <Col flex>
                <T w={700}>Teachers can see the student code</T>
              </Col>
              <Toggle label="Teachers can see the student code" initial={teachersCanInvite} onChange={setInvite} />
            </Row>
          )}
        </Card>
        <Note text="We check every new institution before it opens, and email you the answer." />
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button title={busy ? 'Sending…' : 'Send for approval'} dark arrow flex off={busy || !name.trim()} onPress={create} />
      </Footer>
    </Screen>
  );
}
