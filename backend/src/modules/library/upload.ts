import crypto from 'crypto';
import ApiError from '../../utils/ApiError';
import { firestoreReady, getDoc, setDoc } from './firestore';
import type { Entry } from './folder';
import { forgetPapers } from './papers';

const LARGEST = 1_000_000; // Firestore max document size (~1 MB)
const TYPES = ['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'NUMERIC', 'DESCRIPTIVE'] as const;
const KEYS = 'ABCDEFGH';
const ANSWER_KEYS = ['official', 'provisional', 'missing', 'none'] as const;
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)+$/;

/**
 * Validates a past paper JSON object against the exact Mindoviaa library specification
 * (matching `papers/README.md` and `papers/tools/check.js`).
 * Returns a list of human-readable issues; empty array means valid.
 */
export const validatePaper = (paper: any): string[] => {
  const errors: string[] = [];
  const say = (where: string, what: string) => {
    if (errors.length < 40) errors.push(`${where}: ${what}`);
  };

  if (!paper || typeof paper !== 'object' || Array.isArray(paper)) {
    return ['paper: Must be a JSON object'];
  }

  for (const k of ['schemaVersion', 'id', 'exam', 'branch', 'year', 'title', 'durationMinutes', 'totalMarks', 'totalQuestions', 'source', 'sections']) {
    if (paper[k] === undefined || paper[k] === null || paper[k] === '') {
      say('paper', `"${k}" is required`);
    }
  }

  if (typeof paper.id === 'string' && !ID_PATTERN.test(paper.id)) {
    say('paper', '"id" must be lowercase letters, numbers, and dashes only (e.g. gate-cse-2026-set-1)');
  }
  if (paper.year !== undefined && (!Number.isInteger(paper.year) || paper.year < 1950 || paper.year > 2100)) {
    say('paper', '"year" must be a valid 4-digit integer');
  }
  if (paper.set !== undefined && paper.set !== null && (!Number.isInteger(paper.set) || paper.set < 1)) {
    say('paper', '"set" must be a positive integer or null');
  }
  if (paper.durationMinutes !== undefined && (!(typeof paper.durationMinutes === 'number') || paper.durationMinutes <= 0)) {
    say('paper', '"durationMinutes" must be a positive number');
  }
  if (paper.totalMarks !== undefined && (!(typeof paper.totalMarks === 'number') || paper.totalMarks <= 0)) {
    say('paper', '"totalMarks" must be a positive number');
  }
  if (paper.totalQuestions !== undefined && (!Number.isInteger(paper.totalQuestions) || paper.totalQuestions <= 0)) {
    say('paper', '"totalQuestions" must be a positive integer');
  }

  const answerKey = paper.source?.answerKey;
  const official = answerKey === 'official' || answerKey === 'provisional';
  if (!ANSWER_KEYS.includes(answerKey)) {
    say('paper', `"source.answerKey" must be one of: ${ANSWER_KEYS.join(', ')}`);
  }

  if (paper.instructions !== undefined) {
    if (!Array.isArray(paper.instructions) || paper.instructions.some((line: unknown) => typeof line !== 'string' || !line.trim())) {
      say('paper', '"instructions" must be an array of non-empty strings');
    }
  }

  const passages = new Map<string, number>();
  if (paper.passages !== undefined) {
    if (!Array.isArray(paper.passages)) {
      say('paper', '"passages" must be an array');
    } else {
      for (const p of paper.passages) {
        if (!p || typeof p.id !== 'string' || !p.id.trim()) {
          say('passages', 'each passage must have a non-empty string "id"');
          continue;
        }
        if (typeof p.text !== 'string' || !p.text.trim()) {
          say(`passage ${p.id}`, 'empty text');
        }
        passages.set(p.id, 0);
      }
    }
  }

  if (!Array.isArray(paper.sections) || !paper.sections.length) {
    say('paper', '"sections" must be a non-empty array');
    return errors;
  }

  let totalQuestions = 0;
  let totalMarks = 0;

  for (const s of paper.sections) {
    const sName = typeof s?.title === 'string' && s.title.trim() ? s.title : 'Unnamed section';
    if (!s || typeof s.title !== 'string' || !s.title.trim()) say(sName, 'section "title" is required');
    if (!Array.isArray(s?.questions) || !s.questions.length) {
      say(sName, '"questions" must be a non-empty array');
      continue;
    }

    if (s.attempt !== undefined) {
      const each = new Set(s.questions.map((q: any) => q?.marks));
      if (!Number.isInteger(s.attempt) || s.attempt < 1 || s.attempt >= s.questions.length || each.size !== 1) {
        say(sName, '"attempt" must be an integer fewer than the question count, with equal marks on every question');
      } else {
        totalMarks += s.attempt * (s.questions[0]?.marks ?? 0);
      }
    }

    let lastNum = 0;
    let lastPart = '';

    for (const q of s.questions) {
      const where = `${sName} Q${q?.number ?? '?'}${q?.part ?? ''}`;
      totalQuestions++;
      if (!q || typeof q !== 'object') {
        say(where, 'question must be an object');
        continue;
      }
      if (s.attempt === undefined) totalMarks += typeof q.marks === 'number' ? q.marks : 0;

      if (!Number.isInteger(q.number) || q.number < 1) say(where, '"number" must be a positive integer');
      const nextPart = q.part && q.number === lastNum && q.part.charCodeAt(0) === lastPart.charCodeAt(0) + 1;
      if (lastNum && q.number !== lastNum + 1 && !nextPart) say(where, `number out of sequence after Q${lastNum}${lastPart}`);
      if (q.part !== undefined && (!/^[a-z]$/.test(q.part) || (q.number !== lastNum && q.part !== 'a'))) {
        say(where, `invalid "part" (${q.part})`);
      }
      lastNum = q.number;
      lastPart = q.part ?? '';

      if (!TYPES.includes(q.type)) say(where, `"type" must be one of: ${TYPES.join(', ')}`);
      if (typeof q.text !== 'string' || !q.text.trim()) say(where, 'empty "text"');
      if (q.wordLimit !== undefined && !(Number.isInteger(q.wordLimit) && q.wordLimit > 0)) {
        say(where, '"wordLimit" must be a positive integer');
      }

      if (q.type === 'DESCRIPTIVE' ? answerKey !== 'none' || q.answer !== null : answerKey === 'none') {
        say(where, 'DESCRIPTIVE questions require source.answerKey="none" and answer=null (and vice versa)');
      }

      const keys = [...new Set([...Object.keys(q.options ?? {}), ...Object.keys(q.optionImages ?? {})])].sort();
      for (const [k, v] of Object.entries(q.options ?? {})) {
        if (typeof v !== 'string' || !v.trim()) say(`${where} (${k})`, 'empty option text');
      }
      if (['NUMERIC', 'DESCRIPTIVE'].includes(q.type)) {
        if (keys.length) say(where, `${q.type} questions must not have options`);
      } else if (keys.length < 2 || keys.join('') !== KEYS.slice(0, keys.length)) {
        say(where, `options must be sequential starting at A (got "${keys.join('') || 'none'}")`);
      }

      if (typeof q.marks !== 'number' || typeof q.negativeMarks !== 'number') {
        say(where, '"marks" and "negativeMarks" must be numbers');
      } else if (q.type !== 'SINGLE_CORRECT' && q.negativeMarks) {
        say(where, 'negativeMarks must be 0 for non-SINGLE_CORRECT questions');
      }

      if (!q.subject || !q.topic) say(where, '"subject" and "topic" are required');
      if (q.passage) {
        if (passages.has(q.passage)) passages.set(q.passage, 1);
        else say(where, `passage "${q.passage}" not found in "passages"`);
      }

      if (q.cancelled) {
        if (q.answer !== null) say(where, 'cancelled question must have answer=null');
        continue;
      }
      if (q.answer === null) {
        if (official) say(where, 'missing answer even though source.answerKey is official/provisional');
        continue;
      }
      if (!official) {
        say(where, 'has an answer even though source.answerKey is missing/none');
        continue;
      }

      for (const ans of [q.answer, ...(Array.isArray(q.alsoAccepted) ? q.alsoAccepted : [])]) {
        const parts = String(ans).split(',');
        if (q.type === 'NUMERIC') {
          if (parts.length > 2 || parts.some((n) => !/^-?\d+(\.\d+)?$/.test(n)) || (parts.length === 2 && +parts[0] >= +parts[1])) {
            say(where, `invalid numeric answer "${ans}"`);
          }
        } else if (
          parts.some((k) => !keys.includes(k)) ||
          [...parts].sort().join() !== parts.join() ||
          new Set(parts).size !== parts.length ||
          (q.type === 'SINGLE_CORRECT' && parts.length !== 1)
        ) {
          say(where, `invalid answer "${ans}" for options "${keys.join('')}"`);
        }
      }
    }
  }

  for (const [pid, used] of passages) {
    if (!used) say(`passage ${pid}`, 'unused (no question references it)');
  }
  if (paper.totalQuestions !== undefined && totalQuestions !== paper.totalQuestions) {
    say('paper', `found ${totalQuestions} questions, but totalQuestions is ${paper.totalQuestions}`);
  }
  if (paper.totalMarks !== undefined && Math.abs(totalMarks - paper.totalMarks) > 0.01) {
    say('paper', `marks add up to ${Math.round(totalMarks * 100) / 100}, but totalMarks is ${paper.totalMarks}`);
  }

  return errors;
};

/**
 * Validates and uploads one past paper JSON straight into Firestore,
 * matching the exact document structure and hash of `scripts/uploadPapers.ts`.
 */
export const uploadPaperToFirestore = async (rawJson: string) => {
  if (!firestoreReady()) {
    throw new ApiError(503, 'Firebase Firestore is not configured on this server (FIREBASE_SERVICE_ACCOUNT is missing).');
  }

  let paper: any;
  try {
    paper = JSON.parse(rawJson);
  } catch (e: any) {
    throw new ApiError(400, `Invalid JSON: ${e.message}`);
  }

  const errors = validatePaper(paper);
  if (errors.length) {
    throw new ApiError(400, `Paper validation failed (${errors.length} ${errors.length === 1 ? 'issue' : 'issues'})`, errors);
  }

  const json = JSON.stringify(paper);
  const bytes = Buffer.byteLength(json, 'utf8');
  if (bytes > LARGEST) {
    throw new ApiError(400, `Paper JSON is too large for Firestore (${Math.round(bytes / 1024)} KB; max 1,000 KB).`);
  }

  const hash = crypto.createHash('sha256').update(json).digest('hex').slice(0, 16);
  const entry: Entry = {
    id: paper.id,
    title: paper.title,
    exam: paper.exam,
    branch: paper.branch,
    year: paper.year,
    set: paper.set ?? null,
    language: paper.language || 'English',
    questions: paper.totalQuestions,
    marks: paper.totalMarks,
    minutes: paper.durationMinutes,
    answers: paper.source?.answerKey ?? 'missing',
    hash,
    pictures: [],
  };

  // Preserve any existing pictures metadata if replacing an existing paper that had images.
  const catalogueDoc = await getDoc('library/catalogue');
  const existing: Entry[] = JSON.parse(String(catalogueDoc?.json ?? '[]'));
  const prev = existing.find((e) => e.id === entry.id);
  if (prev?.pictures?.length) entry.pictures = prev.pictures;

  await setDoc(`papers/${entry.id}`, {
    title: entry.title,
    exam: entry.exam,
    branch: entry.branch,
    year: entry.year,
    hash: entry.hash,
    json,
  });

  const nextCatalogue = prev
    ? existing.map((e) => (e.id === entry.id ? entry : e))
    : [...existing, entry];

  await setDoc('library/catalogue', {
    json: JSON.stringify(nextCatalogue),
    updatedAt: new Date().toISOString(),
  });

  // Bust the in-memory server cache so the newly uploaded paper appears immediately.
  forgetPapers();

  return {
    id: entry.id,
    title: entry.title,
    exam: entry.exam,
    branch: entry.branch,
    year: entry.year,
    questions: entry.questions,
    marks: entry.marks,
    durationMinutes: entry.minutes,
    answers: entry.answers,
    replaced: !!prev,
    sizeKB: Math.round((bytes / 1024) * 10) / 10,
  };
};
