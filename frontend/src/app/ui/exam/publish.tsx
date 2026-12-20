import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { type ExamForEditing, minutes, plural, when } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { RadioCards } from '@/ui/inputs';
import { Body, Button, Card, Chips, Col, Footer, Header, Link, Row, Screen, T, Tile, Toggle } from '@/ui/kit';
import { R } from '@/ui/routes';
import { c } from '@/ui/theme';
import { WhenPicker } from '@/ui/when';

type Audience = { _id: string; name: string; students: number };

/** Design 23: Publish and share */
export default function PublishScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const exam = useLoad<ExamForEditing>(id ? `/exams/${id}/edit` : null);
  const places = useLoad<Audience[]>('/exams/audiences');
  return (
    <Screen>
      <Header title="Publish" subtitle={exam.data?.title} />
      {exam.data && places.data ? (
        <Form exam={exam.data} places={places.data} />
      ) : (
        <Body>
          <Waiting
            error={id ? (exam.error ?? places.error) : 'Open an exam from My exams.'}
            retry={() => {
              void exam.reload();
              void places.reload();
            }}
          />
        </Body>
      )}
    </Screen>
  );
}

const RESULTS = ['now', 'manual', 'at'] as const;
const RESULT_NAMES = ['Right after the exam', 'When I release them', 'At a set time'];
/** The exam ends for a student the Nth time they leave the exam screen. 0: it is only recorded. */
const LEAVES = [0, 1, 2, 3, 5];
const LEAVE_NAMES = ['Never', '1st time', '2nd time', '3rd time', '5th time'];

function Form({ exam, places }: { exam: ExamForEditing; places: Audience[] }) {
  const [at, setAt] = useState(0);
  const [start, setStart] = useState<Date | null>(null);
  const [together, setTogether] = useState(true);
  const [open, setOpen] = useState(0);
  const [leaves, setLeaves] = useState(3);
  const [results, setResults] = useState(0);
  const [resultsAt, setResultsAt] = useState<Date | null>(null);
  const [mixQuestions, setMixQuestions] = useState(false);
  const [mixOptions, setMixOptions] = useState(false);
  const [showRank, setShowRank] = useState(true);
  const { busy, error, run } = useAction();
  const place = at > 0 ? places[at - 1] : null;
  // With a start time the clock either runs from that moment for everyone, so the exam is open exactly as long
  // as it takes, or each student gets the full time whenever they begin within a longer period.
  const windows = [exam.durationMinutes + 30, 24 * 60, 7 * 24 * 60];
  const windowNames = [minutes(windows[0]), '1 day', '1 week'];
  const openMinutes = together ? exam.durationMinutes : windows[open];
  const timed = RESULTS[results] === 'at';

  const publish = () =>
    run(async () => {
      const startAt = start?.toISOString() ?? null;
      await api.post(
        `/exams/${exam._id}/publish`,
        place
          ? {
              audience: 'institution',
              institutionId: place._id,
              startAt,
              openMinutes,
              leaveLimit: LEAVES[leaves],
              shuffleQuestions: mixQuestions,
              shuffleOptions: mixOptions,
              showRank,
              results: RESULTS[results],
              resultsAt: timed ? resultsAt?.toISOString() : null,
            }
          : { audience: 'me', startAt },
      );
      router.dismissTo(R.myExams as Href);
    });

  return (
    <>
      <Body gap={16}>
        <T size={19} lh={24} w={800} heading>
          Who can take it?
        </T>
        <RadioCards
          label="Who can take it?"
          initial={0}
          onChange={setAt}
          items={[
            { icon: 'lock', title: 'Only me', note: 'Private practice' },
            ...places.map((p) => ({ icon: 'building' as const, title: p.name, note: plural(p.students, 'student') })),
          ]}
        />
        <T size={19} lh={24} w={800} heading>
          When does it open?
        </T>
        <Card lift={5} gap={12}>
          <Row gap={12}>
            <Tile size={46} bg={c.blue}>
              <Icon name="calendar" />
            </Tile>
            <Col flex>
              <T size={17} w={700}>
                {start ? when(start.toISOString()) : 'Now'}
              </T>
              {start && place ? (
                <T size={14} lh={18} w={600} color={c.soft}>
                  {together ? `Ends ${when(new Date(start.getTime() + openMinutes * 60_000).toISOString())}` : `Open for ${windowNames[open]}`}
                </T>
              ) : null}
            </Col>
            {start ? <Link title="Open now" onPress={() => setStart(null)} /> : null}
          </Row>
          <WhenPicker value={start} onChange={setStart} label="Start time" />
          {start && place ? (
            <>
              <Row gap={12} style={{ minHeight: 44 }}>
                <T w={700} style={{ flex: 1 }}>
                  Clock starts at this time for everyone
                </T>
                <Toggle label="Clock starts at this time for everyone" initial={together} onChange={setTogether} />
              </Row>
              {together ? null : <Chips key={exam.durationMinutes} items={windowNames} initial={[open]} onPick={(picked) => setOpen(picked[0] ?? 0)} />}
            </>
          ) : null}
        </Card>
        {place ? (
          <>
            <T size={19} lh={24} w={800} heading>
              A different order for each student?
            </T>
            <Card lift={5} gap={4}>
              <Switch title="Questions" on={mixQuestions} onChange={setMixQuestions} />
              <Switch title="Options" on={mixOptions} onChange={setMixOptions} />
            </Card>
            <T size={19} lh={24} w={800} heading>
              End the exam when a student leaves the screen?
            </T>
            <Card lift={5}>
              <Chips items={LEAVE_NAMES} initial={[leaves]} onPick={(picked) => setLeaves(picked[0] ?? 0)} />
            </Card>
            <T size={19} lh={24} w={800} heading>
              When do students see their marks?
            </T>
            <Card lift={5} gap={12}>
              <Chips items={RESULT_NAMES} initial={[results]} onPick={(picked) => setResults(picked[0] ?? 0)} />
              {timed ? (
                <>
                  {resultsAt ? (
                    <T size={17} w={700}>
                      {when(resultsAt.toISOString())}
                    </T>
                  ) : null}
                  <WhenPicker value={resultsAt} onChange={setResultsAt} label="Time for the marks" />
                </>
              ) : null}
              <Switch title="Show each student their rank once it is over" on={showRank} onChange={setShowRank} />
            </Card>
          </>
        ) : null}
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button title={busy ? 'Publishing…' : 'Publish exam'} dark arrow flex off={busy || (!!place && timed && !resultsAt)} onPress={publish} />
      </Footer>
    </>
  );
}

const Switch = ({ title, on, onChange }: { title: string; on: boolean; onChange: (on: boolean) => void }) => (
  <Row gap={12} style={{ minHeight: 44 }}>
    <T w={700} style={{ flex: 1 }}>
      {title}
    </T>
    <Toggle label={title} initial={on} onChange={onChange} />
  </Row>
);
