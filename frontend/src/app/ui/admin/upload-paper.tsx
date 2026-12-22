import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { useAction, Note } from '@/ui/data';
import { type PickedFile, sendForm } from '@/ui/files';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Field, Footer, go, Header, Press, Row, Screen, T, Tabs, Tag, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

type UploadResult = {
  id: string;
  title: string;
  exam: string;
  branch: string;
  year: number;
  questions: number;
  marks: number;
  durationMinutes: number;
  answers: string;
  replaced: boolean;
  sizeKB: number;
};

const SAMPLE_PAPER = {
  schemaVersion: '1.0',
  id: 'gate-cse-2026-sample',
  exam: 'GATE',
  branch: 'CSE',
  year: 2026,
  set: 1,
  title: 'GATE 2026 Computer Science Sample Paper',
  language: 'English',
  durationMinutes: 180,
  totalMarks: 3,
  totalQuestions: 2,
  instructions: [
    'Total duration: 180 minutes (3 hours).',
    'This paper has 2 questions carrying a total of 3 marks.',
    'Multiple-Choice Questions (MCQ): Only one option is correct. 1-mark MCQ: -0.33 for wrong answer.',
    'Numerical Answer Type (NAT, 2 marks): Enter a numerical answer; no negative marking.',
    'Unanswered questions carry 0 marks.',
  ],
  source: {
    site: 'https://example.com/paper',
    file: 'CS-sample.pdf',
    answerKey: 'official',
  },
  passages: [],
  sections: [
    {
      title: 'General Aptitude',
      questions: [
        {
          number: 1,
          type: 'SINGLE_CORRECT',
          text: 'The antonym of the word protagonist is ______.',
          options: {
            A: 'agnostic',
            B: 'antagonist',
            C: 'arsonist',
            D: 'activist',
          },
          answer: 'B',
          marks: 1,
          negativeMarks: 0.33,
          subject: 'General Aptitude',
          topic: 'Verbal Ability',
        },
        {
          number: 2,
          type: 'NUMERIC',
          text: 'What is the value of $\\frac{4 + 6}{2}$?',
          answer: '5',
          marks: 2,
          negativeMarks: 0,
          subject: 'General Aptitude',
          topic: 'Quantitative Aptitude',
        },
      ],
    },
  ],
};

const SAMPLE_TEXT = JSON.stringify(SAMPLE_PAPER, null, 2);

const PAPER_FIELDS: [string, string][] = [
  ['schemaVersion', 'Always "1.0".'],
  ['id', 'Unique slug with lowercase letters, numbers, and dashes (e.g. gate-cse-2026-set-1). Reusing an existing id replaces that paper in Firestore.'],
  ['exam', 'Exam group name, e.g. "GATE" or "UPSC".'],
  ['branch', 'Subject/branch code, e.g. "CSE", "DA", "EC", "EE", "ME", "CE", "PRELIMS-GS1", "PRELIMS-CSAT", "MAINS-GS1".'],
  ['year / set', '4-digit integer year; set is an integer (1, 2, ...) or null when there is only one paper.'],
  ['title / language', 'Full printed paper title and language (e.g. "English" or "Hindi").'],
  ['durationMinutes', 'Positive number — total time allowed in minutes (e.g. 180 or 120).'],
  ['totalMarks', 'Total maximum marks. Must match the sum of question marks (or attempt × mark in choice sections).'],
  ['totalQuestions', 'Total question count across all sections.'],
  ['instructions', 'Array of strings — rules & regulations shown to students on the "Before you start" screen (duration, marking scheme, negative marking, calculator rules, etc.).'],
  ['source', '{ "site": "...", "file": "...", "answerKey": "official" | "provisional" | "missing" | "none" }.'],
  ['passages', 'Optional array of shared passages: [{ "id": "p1", "text": "..." }].'],
  ['sections', 'Array of sections: [{ "title": "...", "instruction"?: "...", "attempt"?: 1, "questions": [...] }].'],
];

const QUESTION_FIELDS: [string, string][] = [
  ['number / part', 'Printed question number (positive integer, sequential per section). Optional "part": "a", "b" for sub-parts.'],
  ['type', 'One of: SINGLE_CORRECT, MULTIPLE_CORRECT, NUMERIC, DESCRIPTIVE.'],
  ['text', 'Question wording. Supports LaTeX ($...$ / $$...$$), tables (\\begin{array}), and code blocks (```...```).'],
  ['options', 'Object { "A": "...", "B": "..." } (2 to 8 sequential keys A–H). Omit for NUMERIC and DESCRIPTIVE.'],
  ['answer', '"B" for single, "A,C" for multiple (sorted), "9.8" or "9.7,9.9" for numeric range, or null when missing/descriptive/cancelled.'],
  ['alsoAccepted', 'Optional array of alternate full-mark answers, e.g. ["D"] or ["4.0,4.1"].'],
  ['cancelled', 'Set true when an official key dropped/cancelled the question (answer must be null).'],
  ['marks / negativeMarks', 'Numbers. negativeMarks must be 0 for MULTIPLE_CORRECT, NUMERIC, and DESCRIPTIVE.'],
  ['wordLimit', 'Optional positive integer for DESCRIPTIVE answers (e.g. 150 or 250).'],
  ['subject / topic', 'Required non-empty strings used for Practice, Revision, and Progress tracking.'],
  ['passage / note', 'Optional passage id (must exist in passages[]) and optional note string.'],
];

const WRITING_RULES = [
  'Inline formulas go between single dollar signs: $\\frac{n^2}{2}$. Display formulas go between $$...$$.',
  'Use \\$ for a literal dollar sign outside code blocks.',
  'Tables use $$\\begin{array}{|c|c|}\\hline ... \\end{array}$$ with words inside \\text{}.',
  'Code blocks go between triple backticks (```) with indentation preserved.',
  'DESCRIPTIVE questions require source.answerKey = "none" and answer = null.',
  'Maximum size per paper JSON is 1 MB (Firestore single-document limit).',
];

function previewOf(raw: string): { ok: true; summary: string; id: string; sizeKB: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: '' };
  try {
    const p = JSON.parse(trimmed);
    const sizeKB = Math.round((new TextEncoder().encode(trimmed).length / 1024) * 10) / 10;
    if (!p || typeof p !== 'object' || Array.isArray(p)) return { ok: false, error: 'Root value must be a JSON object.' };
    const rulesCount = Array.isArray(p.instructions) ? p.instructions.length : 0;
    const parts = [
      p.exam && p.branch ? `${p.exam} · ${p.branch}` : p.exam || p.branch,
      p.year ? `${p.year}${p.set ? ` Set ${p.set}` : ''}` : '',
      p.totalQuestions ? `${p.totalQuestions} questions` : '',
      p.totalMarks ? `${p.totalMarks} marks` : '',
      p.durationMinutes ? `${p.durationMinutes} min` : '',
      `${rulesCount} rule${rulesCount === 1 ? '' : 's'}`,
      `${sizeKB} KB`,
    ].filter(Boolean);
    return { ok: true, id: String(p.id ?? ''), summary: parts.join(' · '), sizeKB };
  } catch (e: any) {
    return { ok: false, error: `Invalid JSON syntax: ${e.message}` };
  }
}

export default function UploadPaperScreen() {
  const [tab, setTab] = useState(0); // 0 = Upload JSON file, 1 = Paste JSON
  const [file, setFile] = useState<PickedFile | null>(null);
  const [fileText, setFileText] = useState('');
  const [pasted, setPasted] = useState('');
  const [showGuide, setShowGuide] = useState(true);
  const [copied, setCopied] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);
  const [done, setDone] = useState<UploadResult | null>(null);
  const { busy, error, setError, run } = useAction();

  const activeText = tab === 0 ? fileText : pasted;
  const preview = previewOf(activeText);
  const canUpload = !busy && (tab === 0 ? !!file : !!pasted.trim()) && (tab === 0 && !fileText ? true : preview.ok);

  const chooseFile = () =>
    run(async () => {
      setDone(null);
      setIssues([]);
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      const asset = result.canceled ? null : result.assets[0];
      if (!asset) return;
      const size = asset.size ?? asset.file?.size ?? 0;
      if (size > 1_000_000) throw new Error('File is larger than 1 MB (Firestore limit).');
      const name = asset.name || 'paper.json';
      if (!name.toLowerCase().endsWith('.json')) throw new Error('Please choose a .json file.');
      setFile({ uri: asset.uri, name, type: 'application/json', size, file: asset.file });
      if (Platform.OS === 'web' && asset.file) {
        setFileText(await asset.file.text());
      } else {
        setFileText('');
      }
    });

  const upload = () =>
    run(async () => {
      setDone(null);
      setIssues([]);
      setError('');
      try {
        const res =
          tab === 0 && file
            ? await sendForm('post', '/library/admin/upload', {}, [{ field: 'file', file }])
            : await sendForm('post', '/library/admin/upload', { paper: pasted.trim() }, []);
        setDone(res.data.data as UploadResult);
      } catch (e: any) {
        const list = e?.response?.data?.errors;
        if (Array.isArray(list) && list.length) setIssues(list.map(String));
        throw e;
      }
    });

  const copySample = async () => {
    await Clipboard.setStringAsync(SAMPLE_TEXT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const loadSample = () => {
    setTab(1);
    setPasted(SAMPLE_TEXT);
    setDone(null);
    setIssues([]);
    setError('');
  };

  return (
    <Screen size="page">
      <Header title="Upload past paper" subtitle="Add or replace a paper in the library" />
      <Body gap={16}>
        {done ? (
          <Card bg={c.green} lift={5} gap={10}>
            <Row gap={10}>
              <Tile size={40} bg={c.white}>
                <Icon name="check" />
              </Tile>
              <Col flex>
                <T size={20} lh={26} w={800}>
                  {done.replaced ? 'Paper replaced' : 'Paper uploaded'}
                </T>
                <T size={14} lh={19} w={600}>
                  {`${done.title} (${done.id})`}
                </T>
              </Col>
            </Row>
            <T size={14} lh={20} w={700}>
              {`${done.exam} · ${done.branch} · ${done.year} · ${done.questions} questions · ${done.marks} marks · ${done.durationMinutes} min · ${done.sizeKB} KB`}
            </T>
            <Row gap={10}>
              <Button title="Open Past papers" dark onPress={() => go('library')} />
              <Button
                title="Upload another"
                bg={c.white}
                onPress={() => {
                  setDone(null);
                  setFile(null);
                  setFileText('');
                  setPasted('');
                }}
              />
            </Row>
          </Card>
        ) : null}

        <Card lift={4} gap={14}>
          <Tabs
            key={tab}
            items={['Upload JSON file', 'Paste JSON']}
            initial={tab}
            onChange={(i) => {
              setTab(i);
              setError('');
              setIssues([]);
            }}
          />

          {tab === 0 ? (
            file ? (
              <Card bg={c.cream} gap={8}>
                <Row gap={12}>
                  <Tile size={44} bg={c.yellow}>
                    <Icon name="file" />
                  </Tile>
                  <Col flex style={{ minWidth: 0 }}>
                    <T size={16} lh={21} w={800} lines={1}>
                      {file.name}
                    </T>
                    <T size={13} lh={18} w={600} color={c.soft}>
                      {`${Math.round(((file.size ?? 0) / 1024) * 10) / 10} KB · Ready to validate and upload`}
                    </T>
                  </Col>
                  <Button
                    title="Change"
                    height={38}
                    padX={12}
                    onPress={() => {
                      setFile(null);
                      setFileText('');
                      setError('');
                      setIssues([]);
                    }}
                  />
                </Row>
                {fileText && preview.ok ? (
                  <T size={13} lh={18} w={700} color={c.good}>
                    {`Preview: ${preview.summary}`}
                  </T>
                ) : fileText && !preview.ok && preview.error ? (
                  <Note bad text={preview.error} />
                ) : null}
              </Card>
            ) : (
              <Press
                onPress={busy ? undefined : chooseFile}
                style={{
                  alignItems: 'center',
                  gap: 10,
                  paddingVertical: 34,
                  paddingHorizontal: 16,
                  borderRadius: 18,
                  borderWidth: 2.5,
                  borderColor: c.ink,
                  borderStyle: 'dashed',
                  backgroundColor: c.cream,
                }}
              >
                <Tile size={54} bg={c.yellow}>
                  <Icon name="upload" />
                </Tile>
                <T size={19} lh={24} w={800}>
                  Choose a .json paper file
                </T>
                <T size={14} lh={18} w={600} color={c.soft} center>
                  Validated against the full Mindoviaa paper schema · up to 1 MB
                </T>
              </Press>
            )
          ) : (
            <Col gap={10}>
              <Row gap={8} style={{ flexWrap: 'wrap', justifyContent: 'space-between' }}>
                <T size={14} lh={19} w={700} color={c.soft}>
                  Paste the complete paper JSON below
                </T>
                <Row gap={8}>
                  <Button title="Load sample" height={36} padX={12} bg={c.blue} onPress={loadSample} />
                  {pasted ? (
                    <Button
                      title="Clear"
                      height={36}
                      padX={12}
                      onPress={() => {
                        setPasted('');
                        setError('');
                        setIssues([]);
                      }}
                    />
                  ) : null}
                </Row>
              </Row>
              <Field
                placeholder={'{\n  "schemaVersion": "1.0",\n  "id": "gate-cse-2026-set-1",\n  ...\n}'}
                value={pasted}
                onChangeText={(v) => {
                  setPasted(v);
                  setIssues([]);
                }}
                multiline
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={1_000_000}
              />
              {pasted.trim() ? (
                preview.ok ? (
                  <Row gap={8} style={{ flexWrap: 'wrap' }}>
                    <Tag title="Valid JSON" bg={c.green} />
                    <T size={13} lh={18} w={700} color={c.soft}>
                      {preview.summary}
                    </T>
                  </Row>
                ) : (
                  <Note bad text={preview.error} />
                )
              ) : null}
            </Col>
          )}
        </Card>

        <Note bad text={error} />
        {issues.length ? (
          <Card bg={c.coral} lift={4} gap={8}>
            <T size={16} lh={22} w={800}>
              Fix these validation issues and try again:
            </T>
            {issues.map((item, i) => (
              <T key={`${i}-${item}`} size={14} lh={20} w={600}>
                {`• ${item}`}
              </T>
            ))}
          </Card>
        ) : null}

        <Press
          row
          gap={10}
          onPress={() => setShowGuide((v) => !v)}
          style={{
            paddingVertical: 12,
            paddingHorizontal: 14,
            borderRadius: 16,
            borderWidth: 2,
            borderColor: c.ink,
            backgroundColor: c.yellow,
            ...shadow(3),
          }}
        >
          <Icon name="info" size={20} stroke={2.5} />
          <T size={16} lh={22} w={800} style={{ flex: 1 }}>
            Format guide & instructions
          </T>
          <View style={{ transform: [{ rotate: showGuide ? '90deg' : '0deg' }] }}>
            <Icon name="chevron" size={20} stroke={2.5} />
          </View>
        </Press>

        {showGuide ? (
          <Col gap={14}>
            <Card lift={4} gap={10}>
              <T size={18} lh={24} w={800} heading>
                How uploading works
              </T>
              {WRITING_RULES.map((rule, i) => (
                <T key={i} size={14} lh={20} w={600}>
                  {`${i + 1}. ${rule}`}
                </T>
              ))}
              <T size={13} lh={19} w={600} color={c.soft}>
                Note: To include diagram/option PNG images, upload with `npm run papers:upload` from the `papers/` folder (re-uploading a JSON with the same `id` preserves any existing images metadata).
              </T>
            </Card>

            <Card lift={4} gap={10}>
              <T size={18} lh={24} w={800} heading>
                Paper fields
              </T>
              {PAPER_FIELDS.map(([key, desc]) => (
                <Col key={key} gap={2}>
                  <T size={14} lh={18} w={800}>
                    {key}
                  </T>
                  <T size={13} lh={18} w={500} color={c.soft}>
                    {desc}
                  </T>
                </Col>
              ))}
            </Card>

            <Card lift={4} gap={10}>
              <T size={18} lh={24} w={800} heading>
                Question fields
              </T>
              {QUESTION_FIELDS.map(([key, desc]) => (
                <Col key={key} gap={2}>
                  <T size={14} lh={18} w={800}>
                    {key}
                  </T>
                  <T size={13} lh={18} w={500} color={c.soft}>
                    {desc}
                  </T>
                </Col>
              ))}
            </Card>

            <Card lift={4} gap={10}>
              <Row gap={10} style={{ alignItems: 'center' }}>
                <T size={18} lh={24} w={800} heading style={{ flex: 1 }}>
                  Sample paper JSON
                </T>
                <Button title={copied ? 'Copied' : 'Copy'} icon={copied ? 'check' : 'copy'} height={38} padX={12} bg={copied ? c.green : c.white} onPress={() => void copySample()} />
              </Row>
              <View style={{ backgroundColor: c.cream, borderRadius: 12, borderWidth: 1.5, borderColor: 'rgba(26,26,26,0.2)', padding: 12 }}>
                <T size={12} lh={17} w={500}>
                  {SAMPLE_TEXT}
                </T>
              </View>
            </Card>
          </Col>
        ) : null}
      </Body>
      <Footer>
        <Button
          title={busy ? 'Uploading…' : 'Upload'}
          icon="upload"
          dark
          flex
          off={!canUpload}
          onPress={upload}
        />
      </Footer>
    </Screen>
  );
}
