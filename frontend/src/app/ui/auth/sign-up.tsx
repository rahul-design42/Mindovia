import { useEffect, useState } from 'react';

import api, { errorText } from '@/services/api';
import { type Age, AgeFields, ageFields, ageOk, Agree, NO_AGE } from '@/ui/age';
import { passwordOk, PasswordRules, pending, Steps } from '@/ui/auth';
import { KINDS, Note, useAction } from '@/ui/data';
import { Icon } from '@/ui/icons';
import { back, Body, Button, Card, Col, Field, Footer, Header, Press, replace, Row, Screen, T, Tabs, Tile, Toggle } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

const ROLES = [
  { key: 'student', title: 'Student', note: 'Practise exams, join classes', icon: 'grad', bg: c.blue },
  { key: 'teacher', title: 'Teacher', note: 'Run classes, set exams and homework', icon: 'book', bg: c.green },
  { key: 'institution', title: 'Institution', note: 'Manage a coaching centre or school', icon: 'building', bg: c.purple },
] as const;
const STEP_NAMES = ['Who are you?', 'Your details'];
const YEARS = [0, 1, 2, 3].map((n) => String(new Date().getFullYear() + n));

/** Design 3: Sign up */
export default function SignUpScreen() {
  const [step, setStep] = useState(1);
  const [role, setRole] = useState<string>('student');
  const [displayName, setName] = useState('');
  const [username, setUsername] = useState('');
  const [free, setFree] = useState<boolean>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [age, setAge] = useState<Age>(NO_AGE);
  const [exam, setExam] = useState('');
  const [year, setYear] = useState(1);
  const [place, setPlace] = useState('');
  const [kind, setKind] = useState(0);
  const [city, setCity] = useState('');
  const [about, setAbout] = useState('');
  const [approveStudents, setApprove] = useState(true);
  const [teachersCanInvite, setInvite] = useState(true);
  const { busy, error, setError, run } = useAction();

  const runsPlace = role === 'institution';
  const steps = role === 'teacher' ? 2 : 3;
  const stepName = step < 3 ? STEP_NAMES[step - 1] : runsPlace ? 'Your institution' : 'Your exam goal';
  const validName = /^[a-z0-9_]{3,30}$/.test(username);

  useEffect(() => {
    if (!validName) return;
    let old = false;
    const timer = setTimeout(() => {
      api
        .get('/users/check-username', { params: { username } })
        .then((r) => !old && setFree(r.data.data.available))
        .catch(() => {}); // the server checks again when the form is sent
    }, 500);
    return () => {
      old = true;
      clearTimeout(timer);
    };
  }, [username, validName]);

  const student = role === 'student';
  const detailsOk = (!student || ageOk(age)) && !!displayName.trim() && validName && free !== false && /^\S+@\S+\.\S+$/.test(email.trim()) && passwordOk(password, again);

  const create = (withGoal: boolean) =>
    run(async () => {
      const goal = withGoal && exam.trim() ? { targetExamination: exam.trim(), targetYear: Number(YEARS[year]) } : {};
      const institution = runsPlace ? { name: place, institutionType: KINDS[kind][1], city, description: about, approveStudents, teachersCanInvite } : undefined;
      // A refused password is put right where it was typed.
      const refused = (e: unknown) => {
        if (/password/i.test(errorText(e))) setStep(2);
        throw e;
      };
      const { data } = (await api.post('/auth/register', { role, displayName, username, email, password, ...goal, institution, ...(student ? ageFields(age) : {}), agree: true }).catch(refused)).data;
      pending.verifyToken = data.verifyToken;
      pending.email = data.email;
      replace('verifyEmail');
    });
  const next = () => (step < steps ? setStep(step + 1) : create(true));
  const previous = () => {
    setError('');
    if (step > 1) setStep(step - 1);
    else back();
  };

  return (
    <Screen>
      <Header title="Create account" subtitle={`Step ${step} of ${steps} · ${stepName}`} onBack={previous} />
      <Steps at={step} of={steps} />
      {step === 1 ? (
        <Body key="role" top={22} gap={16} right={26}>
          <T size={30} lh={36} w={800}>
            I am a…
          </T>
          {ROLES.map((r) => {
            const on = r.key === role;
            return (
              <Press
                key={r.key}
                row
                gap={12}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setRole(r.key)}
                style={{
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  borderRadius: 20,
                  backgroundColor: r.bg,
                  borderWidth: 2.5,
                  borderColor: c.ink,
                  ...shadow(on ? 6 : 3),
                }}
              >
                <Tile size={46}>
                  <Icon name={r.icon} />
                </Tile>
                <Col flex>
                  <T size={19} lh={24} w={800}>
                    {r.title}
                  </T>
                  <T size={14} lh={18} w={600}>
                    {r.note}
                  </T>
                </Col>
                <Tile size={28} bg={on ? c.ink : c.white} radius={14}>
                  {on ? <Icon name="check" size={16} stroke={3.5} color={c.white} /> : null}
                </Tile>
              </Press>
            );
          })}
          <T size={14} lh={18} w={600} color={c.soft}>
            {runsPlace ? 'Your institution is set up in the next steps.' : 'Students and teachers join an institution later, with a code.'}
          </T>
        </Body>
      ) : step === 2 ? (
        <Body key="details" top={22}>
          <Field label="Your name" value={displayName} onChangeText={setName} maxLength={60} autoComplete="name" />
          <Col gap={4}>
            <Field
              label="Username"
              value={username}
              onChangeText={(v) => {
                setFree(undefined);
                setUsername(v.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 30));
              }}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username-new"
            />
            {!validName || free === undefined ? (
              <T size={14} lh={18} w={600} color={c.soft}>
                {!validName ? '3 to 30 letters, numbers or _' : 'Checking…'}
              </T>
            ) : (
              <Row gap={6} style={{ alignItems: 'center' }} accessibilityRole={free ? undefined : 'alert'}>
                <Tile size={18} bg={free ? c.good : c.bad} radius={9}>
                  <Icon name={free ? 'check' : 'close'} size={11} stroke={4} color={c.white} />
                </Tile>
                <T size={14} lh={18} w={700} color={free ? c.good : c.bad}>
                  {free ? 'Valid username' : 'Username already exists'}
                </T>
              </Row>
            )}
          </Col>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
          />
          {student ? <AgeFields value={age} onChange={setAge} /> : null}
          <Field label="Password" secure value={password} onChangeText={setPassword} autoCapitalize="none" autoComplete="new-password" />
          <Field label="Type it again" secure value={again} onChangeText={setAgain} autoCapitalize="none" autoComplete="new-password" right={null} />
          <PasswordRules password={password} again={again} />
          <Note bad text={error} />
        </Body>
      ) : runsPlace ? (
        <Body key="place" top={22}>
          <Field label="Institution name" value={place} onChangeText={setPlace} maxLength={120} />
          <Col gap={6}>
            <T size={14} lh={18} w={700}>
              What kind of place is it?
            </T>
            <Tabs items={KINDS.map((k) => k[0])} initial={kind} onChange={setKind} />
          </Col>
          <Field label="City" value={city} onChangeText={setCity} maxLength={80} />
          <Field label="About it" value={about} onChangeText={setAbout} maxLength={1000} multiline boxStyle={{ height: 96, paddingVertical: 10 }} />
          <Card lift={4} gap={10}>
            <Row gap={12} style={{ minHeight: 44 }}>
              <Col flex>
                <T w={700}>Approve students before they join</T>
                <T size={14} lh={18} w={600} color={c.soft}>
                  Teachers always need your approval
                </T>
              </Col>
              <Toggle label="Approve students before they join" initial={approveStudents} onChange={setApprove} />
            </Row>
            <Row gap={12} style={{ minHeight: 44 }}>
              <Col flex>
                <T w={700}>Teachers can see the student code</T>
              </Col>
              <Toggle label="Teachers can see the student code" initial={teachersCanInvite} onChange={setInvite} />
            </Row>
          </Card>
          <Note text="We check every new institution before it opens, and email you the answer." />
          <Note bad text={error} />
        </Body>
      ) : (
        <Body key="goal" top={22}>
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
          <T size={14} lh={18} w={600} color={c.soft}>
            You can change this later in your profile.
          </T>
          <Note bad text={error} />
        </Body>
      )}
      <Footer column>
        {step === steps ? <Agree adult={!student} /> : null}
        <Button
          title={busy ? 'Creating…' : step === steps ? 'Create account' : 'Next'}
          dark
          arrow
          off={busy || (step === 2 && !detailsOk) || (step === 3 && !(runsPlace ? place : exam).trim())}
          onPress={next}
        />
        {step === 3 && !runsPlace ? <Button title="Skip for now" height={48} off={busy} onPress={() => create(false)} /> : null}
      </Footer>
    </Screen>
  );
}
