import { useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { Note, useAction } from '@/ui/data';
import { back, Body, Button, Col, Field, Footer, Header, Screen, T, Tabs } from '@/ui/kit';
import type { User } from '@/types';

const YEARS = [0, 1, 2, 3].map((n) => String(new Date().getFullYear() + n));

export default function GoalScreen() {
  const { user } = useAuth();
  return user ? <Goal key={user._id} user={user} /> : null;
}

function Goal({ user }: { user: User }) {
  const { updateUser } = useAuth();
  const [exam, setExam] = useState(user.targetExamination ?? '');
  const [year, setYear] = useState(Math.max(0, YEARS.indexOf(String(user.targetYear))));
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      updateUser((await api.put('/users/profile', { targetExamination: exam.trim(), targetYear: Number(YEARS[year]) })).data.data);
      back();
    });
  return (
    <Screen>
      <Header title="Exam goal" />
      <Body top={22}>
        <T size={30} lh={36} w={800}>
          What are you preparing for?
        </T>
        <Field label="Exam" value={exam} onChangeText={setExam} maxLength={80} placeholder="For example: UPSC, NEET, class 10 boards" />
        <Col gap={6}>
          <T size={14} lh={18} w={700}>
            Which year?
          </T>
          <Tabs items={YEARS} initial={year} onChange={setYear} />
        </Col>
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button title={busy ? 'Saving…' : 'Save'} dark iconRight="check" flex off={busy || !exam.trim()} onPress={save} />
      </Footer>
    </Screen>
  );
}
