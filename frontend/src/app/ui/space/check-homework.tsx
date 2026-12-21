import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { when } from '@/ui/exams';
import { back, Body, Button, Col, Field, Footer, Header, Link, Row, Screen, T } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { StateTag, type WorkState } from '@/ui/space/homework';
import { c } from '@/ui/theme';

import { Handed, type Submission } from './homework';

type Found = {
  homework: { _id: string; title: string; dueAt: string; maxMarks: number };
  student: { _id: string; displayName: string; avatar?: string };
  state: WorkState;
  submission: Submission | null;
};

/** Design 41: a teacher reads one student's homework and checks it. Params: id (homework), student. */
export default function CheckHomeworkScreen() {
  const { id, student } = useLocalSearchParams<{ id?: string; student?: string }>();
  const path = id && student ? `/homework/${id}/submissions/${student}` : null;
  const { data, error, viewing, reload } = useLoad<Found>(path);
  return (
    <Screen>
      <Header title={viewing ? 'Homework' : 'Check homework'} subtitle={data?.homework.title} />
      {!data ? (
        <Body>
          <Waiting error={path ? error : 'Open a student from a homework.'} retry={reload} />
        </Body>
      ) : (
        <Check key={data.submission?.checked?.at ?? data.submission?.submittedAt ?? 'none'} found={data} path={path!} viewing={viewing} />
      )}
    </Screen>
  );
}

function Check({ found, path, viewing }: { found: Found; path: string; viewing: boolean }) {
  const { homework, student, submission } = found;
  const done = submission?.checked ?? null;
  const [marks, setMarks] = useState(done?.marks === null || done?.marks === undefined ? '' : String(done.marks));
  const [remark, setRemark] = useState(done?.remark ?? '');
  const { busy, error, run } = useAction();
  const send = (body: object) =>
    run(async () => {
      await api.put(`${path}/check`, body);
      back();
    });
  return (
    <>
      <Body>
        <Row gap={12}>
          <Avatar uri={student.avatar} name={student.displayName} size={48} bg={c.blue} />
          <Col flex>
            <T size={18} lh={23} w={800} lines={1}>
              {student.displayName}
            </T>
            {submission ? (
              <T size={14} lh={18} w={600} color={c.soft}>
                {when(submission.submittedAt)}
              </T>
            ) : null}
          </Col>
          <StateTag state={found.state} late={submission?.late} marks={done?.marks} maxMarks={homework.maxMarks} />
        </Row>
        {submission && viewing ? (
          <>
            <Handed work={submission} />
            {done?.remark ? <Note icon="pencil" text={done.remark} /> : null}
          </>
        ) : submission ? (
          <>
            <Handed work={submission} />
            {homework.maxMarks ? (
              <Field
                label={`Marks out of ${homework.maxMarks}`}
                value={marks}
                onChangeText={(v) => setMarks(v.replace(/[^0-9.]/g, ''))}
                maxLength={6}
                keyboardType="decimal-pad"
              />
            ) : null}
            <Field
              label="Remark"
              value={remark}
              onChangeText={setRemark}
              maxLength={1000}
              multiline
              boxStyle={{ minHeight: 90, paddingVertical: 10 }}
            />
            <Note bad text={error} />
            {done ? (
              <View style={{ alignItems: 'center' }}>
                <Link title="Give it back to be done again" onPress={() => send({ undo: true })} />
              </View>
            ) : null}
          </>
        ) : null}
      </Body>
      {submission && !viewing ? (
        <Footer>
          <Button
            title={busy ? 'Saving…' : done ? 'Save' : 'Mark as checked'}
            dark
            iconRight="check"
            flex
            off={busy || (homework.maxMarks > 0 && marks === '')}
            onPress={() => send({ marks, remark })}
          />
        </Footer>
      ) : null}
    </>
  );
}
