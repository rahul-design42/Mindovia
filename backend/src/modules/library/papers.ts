import fs from 'fs';
import path from 'path';
import ApiError from '../../utils/ApiError';
import { firestoreReady, getDoc } from './firestore';
import { type Entry, readFolder } from './folder';

/*
 * Where the past papers come from, and the ones in memory. They are the same for everyone and nobody can change them.
 *
 * In Firestore: `library/catalogue` (the list), `papers/<id>` (one paper as JSON) and `pictures/<id>~<file>`.
 * On a developer's computer without a Firebase key, LIBRARY_DIR names the folder to read instead.
 */

const dirOf = () => (process.env.LIBRARY_DIR ? path.resolve(__dirname, '../../..', process.env.LIBRARY_DIR) : '');
export const libraryReady = () => firestoreReady() || !!dirOf();

let folder: ReturnType<typeof readFolder> | null = null;
const local = () => (folder ??= readFolder(dirOf()));

const fetchList = async (): Promise<Entry[]> => {
  if (!firestoreReady()) return [...local().values()].map((p) => p.entry);
  return JSON.parse(String((await getDoc('library/catalogue'))?.json ?? '[]'));
};
const fetchPaper = async (id: string) => {
  const json = firestoreReady() ? (await getDoc(`papers/${id}`))?.json : local().get(id)?.json;
  return json ? JSON.parse(String(json)) : null;
};

/** The same request made twice at once is sent once. */
const waiting = new Map<string, Promise<any>>();
const once = <T>(name: string, work: () => Promise<T>): Promise<T> => {
  const had = waiting.get(name);
  if (had) return had;
  const run = work().finally(() => waiting.delete(name));
  waiting.set(name, run);
  return run;
};
const closed = (e: unknown) => {
  console.error('[library]', e instanceof Error ? e.message : e);
  return new ApiError(503, 'Past papers cannot be opened right now. Please try again in a moment.');
};

const FRESH = 10 * 60_000;
let list: { entries: Entry[]; at: number } | null = null;
export const catalogue = async (): Promise<Entry[]> => {
  if (list && Date.now() - list.at < FRESH) return list.entries;
  if (!libraryReady()) throw closed('Neither FIREBASE_SERVICE_ACCOUNT nor LIBRARY_DIR is set');
  try {
    const entries = await once('list', fetchList);
    list = { entries, at: Date.now() };
    return entries;
  } catch (e) {
    if (!list) throw closed(e);
    // An old list is better than none. Asked again in a minute.
    list.at = Date.now() - FRESH + 60_000;
    return list.entries;
  }
};
export const entryOf = async (id: string) => {
  const entry = (await catalogue()).find((e) => e.id === id);
  if (!entry) throw new ApiError(404, 'Exam not found');
  return entry;
};

export type LibraryPaper = {
  id: string; hash: string; title: string; exam: string; branch: string; year: number; set: number | null; minutes: number; marks: number; answers: string;
  instructions: string[];
  sections: { _id: string; title: string; instructions: string; attempt: number | null }[];
  passages: any[];
  /** In the shape of the Question model, so that marking and showing them is the same. `_id` is "<paper>.<place>". */
  questions: any[];
};

/** Pictures of a paper have an address that begins so, instead of one at Cloudinary (see `pictureOut`). */
const shape = (raw: any, hash: string): LibraryPaper => {
  const picture = (file?: string) => (file ? { url: `library:${raw.id}/${file}?v=${hash}` } : undefined);
  const passageId = (id?: string) => (id ? `${raw.id}.${id}` : undefined);
  let at = 0;
  return {
    id: raw.id, hash, title: raw.title, exam: raw.exam, branch: raw.branch, year: raw.year, set: raw.set ?? null, minutes: raw.durationMinutes, marks: raw.totalMarks, answers: raw.source?.answerKey ?? 'missing',
    instructions: Array.isArray(raw.instructions) ? raw.instructions.filter((s: unknown) => typeof s === 'string' && s.trim()) : [],
    sections: raw.sections.map((s: any, i: number) => ({ _id: `s${i}`, title: s.title, instructions: s.instruction ?? '', attempt: s.attempt ?? null })),
    passages: (raw.passages ?? []).map((p: any) => ({ _id: passageId(p.id), text: p.text, image: picture(p.image) })),
    questions: raw.sections.flatMap((s: any, i: number) => s.questions.map((q: any) => ({
      _id: `${raw.id}.${at}`, at: at++, lib: raw.id, sectionId: `s${i}`, label: `${q.number}${q.part ? ` (${q.part})` : ''}`,
      questionType: q.type, questionText: q.text, image: picture(q.image), options: q.options ?? {},
      optionImages: q.optionImages ? Object.fromEntries(Object.entries<string>(q.optionImages).map(([k, f]) => [k, picture(f)])) : undefined,
      correctAnswer: q.answer ?? '', alsoAccepted: q.alsoAccepted, cancelled: !!q.cancelled,
      // GATE gives everyone the marks of a cancelled question. UPSC takes it out of the paper.
      dropped: !!q.cancelled && raw.exam === 'UPSC',
      marks: q.marks, negativeMarks: q.negativeMarks, wordLimit: q.wordLimit, passageId: passageId(q.passage), subject: q.subject, topic: q.topic
    })))
  };
};

const MOST = 150;
const papers = new Map<string, LibraryPaper>();
export const paperById = async (id: string): Promise<LibraryPaper> => {
  const entry = await entryOf(id);
  const had = papers.get(id);
  if (had?.hash === entry.hash) {
    papers.delete(id); // the ones used last stay longest
    papers.set(id, had);
    return had;
  }
  let raw: any;
  try {
    raw = await once(id, () => fetchPaper(id));
  } catch (e) {
    if (had) return had;
    throw closed(e);
  }
  if (!raw) throw closed(`${id} is in the list but not there`);
  const paper = shape(raw, entry.hash);
  papers.delete(id);
  papers.set(id, paper);
  if (papers.size > MOST) papers.delete(papers.keys().next().value!);
  return paper;
};

const pictures = new Map<string, Buffer>();
export const pictureFile = async (id: string, file: string): Promise<Buffer> => {
  const entry = await entryOf(id);
  if (!entry.pictures.includes(file)) throw new ApiError(404, 'Not found');
  const name = `${id}~${file}`;
  const had = pictures.get(`${name}~${entry.hash}`);
  if (had) return had;
  let data: any;
  try {
    data = await once(name, async () => (firestoreReady() ? (await getDoc(`pictures/${name}`))?.data : fs.readFileSync(path.join(local().get(id)!.folder, file))));
  } catch (e) {
    throw closed(e);
  }
  if (!Buffer.isBuffer(data)) throw closed(`${name} is missing`);
  pictures.set(`${name}~${entry.hash}`, data);
  if (pictures.size > 400) pictures.delete(pictures.keys().next().value!);
  return data;
};

/** Forgets everything in memory, for tests. */
export const forgetPapers = () => {
  list = null;
  folder = null;
  papers.clear();
  pictures.clear();
};
