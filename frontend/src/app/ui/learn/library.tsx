import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import api from '@/services/api';
import { Empty, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { mark, minutes, plural } from '@/ui/exams';
import { Icon, type IconName } from '@/ui/icons';
import { Body, Button, Card, Col, go, Header, IconButton, Press, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

type Paper = { _id: string; title: string; year: number; set: number | null; questions: number; marks: number; durationMinutes: number; answers: string; added: boolean };
type Part = { _id: string; group: string; name: string; papers: Paper[] };
type Exam = { _id: string; name: string; parts: Part[] };

const TINTS = [c.blue, c.green, c.purple, c.coral, c.yellow];
const EXAM_ICONS: Record<string, IconName> = { GATE: 'grad', UPSC: 'shield' };
const years = (papers: Paper[]) => {
  const all = papers.map((p) => p.year);
  const [first, last] = [Math.min(...all), Math.max(...all)];
  return first === last ? String(first) : `${first} to ${last}`;
};

/** The list as it was last seen, so that going from an exam to its papers does not wait at every step. */
let seen: { by?: string; list?: Exam[] } = {};

/**
 * Past papers, step by step: the exams, the stages of an exam that has them (Prelims, Mains), its subjects, their papers.
 * Each step is this screen again with more in its address, so Back goes one step up.
 */
export default function LibraryScreen() {
  const { exam: examId, stage, part: partId } = useLocalSearchParams<{ exam?: string; stage?: string; part?: string }>();
  const { user } = useAuth();
  const by = user?._id;
  const { data: loaded, error, reload } = useLoad<Exam[]>('/library');
  useEffect(() => {
    if (loaded) seen = { by, list: loaded };
  }, [loaded, by]);
  const data = loaded ?? (seen.by === by ? seen.list : undefined);
  const exam = data?.find((e) => e._id === examId);
  const part = exam?.parts.find((p) => p._id === partId);
  const inStage = exam?.parts.filter((p) => !stage || p.group === stage) ?? [];
  const lost = !!data && ((!!examId && !inStage.length) || (!!partId && !part));
  const admin = user?.globalRole === 'Platform Admin';
  return (
    <Screen size="page">
      <Header
        title={part?.name ?? (exam && stage) ?? exam?.name ?? 'Past papers'}
        subtitle={part ? [exam!.name, part.group].filter(Boolean).join(' · ') : exam && stage ? exam.name : undefined}
        right={admin ? <IconButton icon="plus" label="Upload paper" bg={c.yellow} onPress={() => go('uploadPaper')} /> : undefined}
      />
      <Body gap={16}>
        {!data ? (
          <Waiting error={error} retry={reload} />
        ) : lost || !data.length ? (
          <Empty icon="book" title="No papers here" text="" />
        ) : part ? (
          <Papers papers={part.papers} reload={reload} />
        ) : exam ? (
          <Parts exam={exam} parts={inStage} stage={stage} />
        ) : (
          <Grid min={340} gap={16}>
            {data.map((e, i) => (
              <Choice
                key={e._id}
                icon={EXAM_ICONS[e._id] ?? 'book'}
                tint={TINTS[i % TINTS.length]}
                title={e.name}
                note={plural(e.parts.reduce((n, p) => n + p.papers.length, 0), 'paper')}
                onPress={() => go('library', { exam: e._id })}
              />
            ))}
          </Grid>
        )}
      </Body>
    </Screen>
  );
}

function Choice({ icon, tint, title, note, onPress }: { icon: IconName; tint: string; title: string; note: string; onPress: () => void }) {
  return (
    <Press onPress={onPress}>
      <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Tile size={46} bg={tint}>
          <Icon name={icon} />
        </Tile>
        <Col flex>
          <T size={17} w={700}>
            {title}
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            {note}
          </T>
        </Col>
        <Icon name="chevron" size={20} stroke={2.5} />
      </Card>
    </Press>
  );
}

/** The stages of an exam that has them, until one is chosen; otherwise the subjects. */
function Parts({ exam, parts, stage }: { exam: Exam; parts: Part[]; stage?: string }) {
  const stages = stage ? [] : [...new Set(parts.map((p) => p.group))].filter(Boolean);
  const count = (of: Part[]) => {
    const papers = of.flatMap((p) => p.papers);
    return `${years(papers)} · ${plural(papers.length, 'paper')}`;
  };
  return (
    <Grid min={340} gap={16}>
      {stages.length
        ? stages.map((name, i) => (
            <Choice
              key={name}
              icon={name === 'Mains' ? 'pencil' : 'target'}
              tint={TINTS[i % TINTS.length]}
              title={name}
              note={count(parts.filter((p) => p.group === name))}
              onPress={() => go('library', { exam: exam._id, stage: name })}
            />
          ))
        : parts.map((p, i) => (
            <Choice
              key={p._id}
              icon="book"
              tint={TINTS[i % TINTS.length]}
              title={p.name}
              note={count([p])}
              onPress={() => go('library', { exam: exam._id, ...(stage ? { stage } : {}), part: p._id })}
            />
          ))}
    </Grid>
  );
}

/** The papers of one subject, the newest first. One tap adds a paper to the person's own list. */
function Papers({ papers, reload }: { papers: Paper[]; reload: () => Promise<void> }) {
  const [adding, setAdding] = useState('');
  const { busy, error, run } = useAction();
  const add = (p: Paper) =>
    run(async () => {
      setAdding(p._id);
      await api.post(`/library/${p._id}`);
      await reload();
    });
  return (
    <>
      <Note bad text={error} />
      <Grid min={340}>
        {papers.map((p) => {
          const row = (
            <Card lift={4} pad={14} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Col flex gap={2}>
                <Row gap={8}>
                  <T size={20} lh={26} w={800}>
                    {p.year}
                    {p.set ? <T size={16} lh={26} w={700} color={c.soft}>{`  Set ${p.set}`}</T> : null}
                  </T>
                  {p.answers === 'missing' ? <Tag title="No answers" bg={c.coral} /> : null}
                </Row>
                <T size={14} lh={19} w={600} color={c.soft}>
                  {[plural(p.questions, 'question'), minutes(p.durationMinutes), `${mark(p.marks)} marks`].join(' · ')}
                </T>
              </Col>
              {p.added ? (
                <Row gap={8}>
                  <Tag title="Added" bg={c.green} />
                  <Icon name="chevron" size={20} stroke={2.5} />
                </Row>
              ) : (
                <Button title={busy && adding === p._id ? 'Adding…' : 'Add'} icon="plus" label={`Add ${p.title}`} bg={c.yellow} height={44} off={busy} onPress={() => add(p)} />
              )}
            </Card>
          );
          return p.added ? (
            <Press key={p._id} label={`Open ${p.title}`} onPress={() => go('instructions', { id: p._id })}>
              {row}
            </Press>
          ) : (
            <Col key={p._id}>{row}</Col>
          );
        })}
      </Grid>
    </>
  );
}
