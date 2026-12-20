import type { Line } from './pdf-lines';

/**
 * Turns the lines of a printed question paper into sections and questions, with rules only.
 *
 *  1. The answer key or solutions at the end are set apart.
 *  2. Every line that could start a question is a candidate. The best run of numbers through them wins,
 *     so "1. 2. 3." inside a question is not mistaken for new questions.
 *  3. Each question is split into text, options, answer and explanation.
 *  4. What looks wrong is noted in `doubts` for the teacher. Nothing is guessed: no printed answer, no answer.
 */
export type Doubt = 'options' | 'figure' | 'number' | 'characters' | 'passage';
export interface ReadQuestion {
  number: number;
  type: 'SINGLE_CORRECT' | 'MULTIPLE_CORRECT' | 'DESCRIPTIVE';
  text: string;
  options: string[];
  correct: string[];
  marks: number;
  negativeMarks: number;
  explanation: string;
  modelAnswer: string;
  doubts: Doubt[];
}
export interface ReadPaper {
  title: string;
  durationMinutes: number | null;
  sections: { title: string; subject: string; questions: ReadQuestion[] }[];
}

const LETTERS = 'ABCDEFGH';
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();

/* ---------- headings ---------- */

const SECTION = /^(?:SECTION|Section|PART|Part|GROUP|Group)\s*[-–—:.]?\s*['"“‘(]?(?:[A-Z]|[IVX]{1,4}|\d{1,2})['"”’)]?(?=$|[\s:.\-–—(])[^?]{0,90}$/;
const SUBJECT = /^(?:physics|chemistry|biology|botany|zoology|mathematics|maths|english(?: language| comprehension)?|hindi|science|social (?:science|studies)|history|geography|economics|political science|civics|computer(?: science| awareness| knowledge)?|general (?:knowledge|awareness|studies|science|english|intelligence)(?: (?:and|&) (?:reasoning|general awareness))?|(?:logical |verbal |analytical )?reasoning(?: ability)?|quantitative aptitude|numerical ability|current affairs|aptitude)\s*(?:[:\-–(].{0,40})?$/i;
const subjectIn = (s: string) => (/^[A-Z]/.test(s) && SUBJECT.test(s) ? flat(s.replace(/[:\-–(].*$/, '')) : '');
const isHeading = (s: string) => SECTION.test(flat(s)) || !!subjectIn(flat(s));
const DIRECTIONS = /^(?:directions?|instructions?)\b(?!\s+(?:of|in|is|are)\b)/i;
const PASSAGE = /^(?:passage\b|(?:read|study|consider)\s+the\s+(?:following\s+|given\s+)?(?:passage|paragraph|information|data|table|poem|extract|text)\b)/i;
const titleCase = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s\-(&])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : s);

/* ---------- options ---------- */

interface Found { starts: { from: number; to: number }[]; labels: 'letter' | 'number' }
const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii'];
const NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8'];
const FORMS: { labels: string[]; make: (l: string) => string; kind: Found['labels']; roman?: boolean }[] = [];
for (const labels of [[...LETTERS.toLowerCase()], [...LETTERS], NUMBERS]) {
  const kind = labels === NUMBERS ? 'number' : 'letter';
  FORMS.push({ labels, kind, make: (l) => `(?<![\\w)])[(\\[]\\s*${l}\\s*[)\\]]` });
  FORMS.push({ labels, kind, make: (l) => `(?<![^\\s])${l}\\s?\\)` });
  if (kind === 'letter') FORMS.push({ labels, kind, make: (l) => `(?<![^\\s])${l}\\s?[.:](?=\\s|[A-Z0-9])` });
}
FORMS.push({ labels: ROMAN, kind: 'letter', roman: true, make: (l) => `(?<![\\w)])\\(\\s*${l}\\s*\\)` });
const COMPILED = FORMS.map((f) => ({ ...f, res: f.labels.map((l) => new RegExp(f.make(l), 'g')) }));

/** The options inside a question: the longest run of labels, and of equal runs the last. */
const findOptions = (text: string): Found | null => {
  let best: (Found & { roman?: boolean }) | null = null;
  for (const form of COMPILED) {
    const hits = form.res.map((re) => [...text.matchAll(re)].map((m) => ({ from: m.index!, to: m.index! + m[0].length })));
    const opens = (h: { from: number }) => h.from === 0 || /[\n\t]/.test(text[h.from - 1]);
    for (const first of hits[0]) {
      const starts = [first];
      for (let i = 1; i < hits.length; i++) {
        const after = hits[i].filter((h) => h.from >= starts[i - 1].to);
        // "Both (a) and (b)" inside an option: a label at the start of a line or after a gap is the real one.
        const next = (opens(first) && after.find(opens)) || after[0];
        if (!next) break;
        starts.push(next);
      }
      if (starts.length < 2 || (form.roman && (best || starts.length !== 4))) continue;
      if (!best || starts.length > best.starts.length || (starts.length === best.starts.length && starts[0].from > best.starts[0].from)) {
        best = { starts, labels: form.kind, roman: form.roman };
      }
    }
  }
  return best;
};

/* ---------- which lines start a question ---------- */

interface Start { at: number; n: number; style: string; rest: string; indent: number }
const asStart = (line: Line, at: number): Start | null => {
  const s = line.text;
  const styles: [string, RegExp][] = [
    ['q', /^Q(?:ue(?:s(?:tion)?)?)?\s*\.?\s*(?:No\s*\.?)?\s*[-.:]?\s*(\d{1,3})(?!\d)\s*[.):\-–]*\s*(.*)$/i],
    ['dot', /^(\d{1,3})\s*\.(?!\d)\s*(.*)$/], ['paren', /^(\d{1,3})\s*\)\s*(.*)$/],
    ['box', /^[([](\d{1,3})[)\]]\s*(.*)$/], ['bare', /^(\d{1,3})(?:\t(.*)|)$/]
  ];
  for (const [style, re] of styles) {
    const m = s.match(re);
    if (m && Number(m[1]) >= 1 && Number(m[1]) <= 500) return { at, n: Number(m[1]), style, rest: (m[2] ?? '').replace(/^[.)\-–:\s]+/, ''), indent: line.indent };
  }
  return null;
};

const FIRST = /(?:^|\s)(?:[([]\s*[Aa1]\s*[)\]]|[Aa]\s?[.)])/;
const SECOND = /(?:^|\s)(?:[([]\s*[Bb2]\s*[)\]]|[Bb]\s?[.)])/;

/** The numbered instructions on the cover: from the word "Instructions" until the numbers begin again at 1. */
const cover = (lines: Line[], all: Start[]): [number, number] | null => {
  const from = lines.findIndex((l) => /^(?:general\s+|important\s+)?instructions?\b/i.test(l.text));
  if (from < 0) return null;
  let top = 0;
  for (const s of all) {
    if (s.at <= from) continue;
    if (s.n === 1 && top >= 2) return lines.slice(from, s.at).some((l, i, part) => FIRST.test(l.text) && SECOND.test(part.slice(i, i + 5).map((x) => x.text).join('\n'))) ? null : [from, s.at];
    top = Math.max(top, s.n);
  }
  return null;
};

const pickStarts = (lines: Line[]): Start[] => {
  let all = lines.map(asStart).filter((s): s is Start => !!s);
  const skip = cover(lines, all);
  if (skip) all = all.filter((s) => s.at < skip[0] || s.at >= skip[1]);
  // When questions are marked "Q.1", plain numbers are something else.
  const named = all.filter((s) => s.style === 'q');
  if (named.some((s, i) => named[i + 1]?.n === s.n + 1)) all = named;
  if (!all.length) return [];
  // How many option lists, and how many headings, have begun before each line.
  const lists = [0], heads = [0];
  lines.forEach((l, i) => {
    const next = lines.slice(i, i + 5).some((x) => SECOND.test(x.text));
    lists.push(lists[i] + (FIRST.test(l.text) && next ? 1 : 0));
    heads.push(heads[i] + (isHeading(l.text) ? 1 : 0));
  });
  const objective = lists[lines.length] >= 3;
  const asked = (from: number, to: number) => (!objective ? 0 : lists[to] > lists[from] ? 3 : -3);
  const score: number[] = [], via: number[] = [];
  all.forEach((c, i) => {
    score[i] = c.n === 1 ? 2 : 0;
    via[i] = -1;
    for (let j = Math.max(0, i - 800); j < i; j++) {
      const p = all[j];
      const step = c.n - p.n;
      let gain: number;
      if (step === 1) gain = 2;
      else if (step > 1 && step <= 6) gain = 2 - 2 * (step - 1);
      else if (c.n === 1 && p.n > 1) gain = heads[c.at] > heads[p.at] ? 1 : -4;
      else continue;
      gain += (c.style === p.style ? 1 : -2) + (Math.abs(c.indent - p.indent) <= 10 ? 1 : -1) + asked(p.at, c.at);
      if (score[j] + gain > score[i]) { score[i] = score[j] + gain; via[i] = j; }
    }
  });
  let end = 0, top = -Infinity;
  all.forEach((c, i) => {
    const total = score[i] + asked(c.at, lines.length);
    if (total > top) { top = total; end = i; }
  });
  const run: Start[] = [];
  for (let i = end; i >= 0; i = via[i]) run.unshift(all[i]);
  return run;
};

/* ---------- the answer key ---------- */

interface KeyEntry { answer: string; note: string }
const PAIR = /(?:Q\s*\.?\s*)?(\d{1,3})\s*[.):\-–=|\t ]*\s*[([]?\s*([A-Ha-h](?:\s*[,&/]?\s*[A-Ha-h]){0,3}|[1-8])\s*[)\]]?(?=[\s,;|]|\.(?!\d)|$)/g;
const pairsIn = (s: string) => {
  const pairs = [...s.matchAll(PAIR)].map((m) => ({ n: Number(m[1]), answer: m[2] }));
  return pairs.length && !s.replace(PAIR, '').replace(/[\s.,;|]/g, '') ? pairs : [];
};
const isKeyHeading = (s: string) => s.length <= 70 && !/[?]/.test(s) &&
  (/\banswer\s*[-]?\s*keys?\b/i.test(s) || /^(?:detailed\s+|correct\s+)?(?:answers|solutions|hints|explanations)(?:\s*(?:and|&|with|to)\s*[\w\s&]{1,40})?\s*[:\-–]*$/i.test(s));

/** Splits the lines into the paper itself and its answer key. */
const splitKey = (lines: Line[]) => {
  const body: Line[] = [], key: Line[] = [];
  let inKey = false;
  lines.forEach((l, i) => {
    const s = flat(l.text);
    if (!inKey && isKeyHeading(s)) {
      const next = lines.slice(i + 1, i + 8);
      const entries = next.filter((x) => pairsIn(x.text).length || /^\s*(?:Q\s*\.?\s*)?1\s*[.):\t]/.test(x.text)).length;
      const table = next.some((x) => /^\D{0,14}(?:\d{1,3}\s+){3,}\d{1,3}$/.test(x.text));
      // Not a cover line such as "Question paper with answer key": questions with options would follow it.
      const questions = next.some((x) => FIRST.test(x.text) && !pairsIn(x.text).length && SECOND.test(next.map((y) => y.text).join('\n')) && /^[([]?\s*[Aa]/.test(x.text));
      if ((entries || table) && !questions) { inKey = true; return; }
    } else if (inKey && isHeading(s)) {
      // The next section's questions, when each section is followed by its own key.
      const next = lines.slice(i + 1, i + 16).map((x) => x.text);
      if (next.some((x) => /^[([]?\s*[Aa]\s*[)\].]/.test(x)) && next.some((x) => SECOND.test(x))) inKey = false;
    }
    // A row of "1. b  2. c  3. a" is a key wherever it stands.
    (inKey || pairsIn(l.text).length >= 4 ? key : body).push(l);
  });
  return { body, key };
};

/** The key as runs of numbers. A number seen again begins a new run, for papers that number each section from 1. */
const readKey = (lines: Line[]) => {
  const runs: Map<number, KeyEntry>[] = [];
  let open: KeyEntry | null = null, last = 0;
  const put = (n: number, answer: string, note = '') => {
    let run = runs[runs.length - 1];
    if (!run || run.has(n)) runs.push((run = new Map()));
    run.set(n, (open = { answer, note }));
    last = n;
  };
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].text.trim();
    // A table: a row of numbers over a row of answers.
    const numbers = s.match(/^\D{0,14}?((?:\d{1,3}\s+){2,}\d{1,3})$/)?.[1].split(/\s+/).map(Number);
    if (numbers && numbers.every((n, k) => !k || n === numbers[k - 1] + 1)) {
      const answers = flat(lines[i + 1]?.text ?? '').replace(/^(?:correct\s+)?(?:ans(?:wers?)?|key|option)\b[.:\s]*/i, '').split(' ').map((a) => a.replace(/[()[\].]/g, ''));
      if (answers.length === numbers.length && answers.every((a) => /^(?:[A-Ha-h](?:,?[A-Ha-h]){0,3}|[1-8])$/.test(a))) {
        numbers.forEach((n, k) => put(n, answers[k]));
        open = null;
        i++;
        continue;
      }
    }
    const pairs = pairsIn(s);
    if (pairs.length) { pairs.forEach((p) => put(p.n, p.answer)); continue; }
    const m = s.match(/^(?:Q(?:ues(?:tion)?)?\s*\.?\s*(?:No\s*\.?)?\s*)?(\d{1,3})\s*(?:[.):\-–]+(?!\d)|\t)\s*(.*)$/i);
    if (m && (Number(m[1]) === 1 || (Number(m[1]) > last && Number(m[1]) <= last + 6))) {
      const rest = m[2].replace(/^(?:correct\s+)?(?:ans(?:wer)?|option)\s*(?:is\s*)?[.:\-–]*\s*/i, '');
      const a = rest.match(/^(?:[([]\s*([A-Ha-h1-8](?:\s*[,&]\s*[A-Ha-h1-8])*)\s*[)\]]|([A-Ha-h])(?=[.):\t]|\s*$|\s+[-–:]))[\s.):\-–]*(.*)$/);
      if (a) put(Number(m[1]), a[1] ?? a[2], a[3]);
      else put(Number(m[1]), '', rest);
    } else if (open && !isHeading(s)) (open as KeyEntry).note += `\n${s}`;
  }
  return runs;
};

/** "b", "B, D", "3" or the words of an option → option letters. */
const toLetters = (answer: string, options: string[], labels: Found['labels']): string[] => {
  const a = answer.trim().replace(/^[([]\s*|\s*[)\]]\.?$|\.$/g, '');
  const same = options.findIndex((o) => o && o.toLowerCase().replace(/\W+$/, '') === a.toLowerCase().replace(/\W+$/, ''));
  if (/^[A-Ha-h](?:\s*(?:[,&/]|and)?\s*[A-Ha-h])*$/.test(a)) {
    const picked = [...new Set(a.replace(/and/gi, '').toUpperCase().replace(/[^A-H]/g, ''))].sort();
    if (picked.every((l) => LETTERS.indexOf(l) < options.length)) return picked;
  }
  if (labels === 'number' && /^[1-8](?:\s*[,&]\s*[1-8])*$/.test(a)) {
    const picked = [...new Set(a.match(/\d/g)!.map((d) => LETTERS[Number(d) - 1]))].sort();
    if (picked.every((l) => LETTERS.indexOf(l) < options.length)) return picked;
  }
  return same >= 0 ? [LETTERS[same]] : [];
};

/* ---------- marks and time ---------- */

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, half: 0.5, '½': 0.5, '¼': 0.25, '⅓': 1 / 3, 'one-third': 1 / 3, 'one third': 1 / 3, 'one-fourth': 0.25, 'one fourth': 0.25, 'one-half': 0.5 };
const AMOUNT = '(\\d{1,2}\\s?/\\s?\\d|\\d{0,2}\\.\\d+|\\d{1,2}|one[- ]third|one[- ]fourth|one[- ]half|one|two|three|four|five|six|eight|ten|½|¼|⅓)';
const amount = (s: string) => {
  const k = s.toLowerCase().trim();
  if (WORDS[k]) return WORDS[k];
  const [a, b] = k.split('/').map(Number);
  return b ? a / b : a;
};
const round2 = (n: number) => Math.round(n * 100) / 100;
const EACH = [
  new RegExp(`(?:each|every|all)\\b[^.]{0,60}?\\b(?:carr(?:y|ies)|for|of|worth|has|have)\\s+(?:equal\\s+)?(?:\\+\\s?)?${AMOUNT}\\s*marks?`, 'i'),
  new RegExp(`${AMOUNT}\\s*marks?\\s*(?:each|per\\s+question|for\\s+(?:each|every)|(?:will be|is|are)\\s+(?:awarded|given))`, 'i'),
  new RegExp(`(?:correct|right)\\s+(?:answer|response)s?\\s*[:=\\-–]?\\s*\\+?\\s*${AMOUNT}\\s*(?:marks?)?`, 'i')
];
const OFF = [
  new RegExp(`(?:negative|minus|deduct\\w*|penalt\\w+|penali[sz]\\w+)\\b[^.]{0,60}?(?<![\\w.])${AMOUNT}(?![\\w])`, 'i'),
  new RegExp(`(?<![\\w.])${AMOUNT}\\s*(?:marks?)?(?:\\s+of\\s+the\\s+[^.]{0,40})?[^.]{0,40}?(?:deducted|negative|subtracted|penalty)`, 'i'),
  new RegExp(`[-–−]\\s?${AMOUNT}\\s*(?:marks?)?\\s*(?:for|per|if)\\b[^.]{0,30}(?:wrong|incorrect)`, 'i'),
  new RegExp(`(?:wrong|incorrect)\\s+(?:answer|response)s?\\s*[:=]?\\s*[-–−]\\s*${AMOUNT}`, 'i')
];
const marksIn = (text: string) => {
  const s = flat(text);
  const each = EACH.map((re) => s.match(re)?.[1]).find(Boolean);
  const marks = each ? amount(each) : undefined;
  let off: number | undefined, part = false;
  if (/\bno\s+negative\s+mark/i.test(s)) off = 0;
  else {
    const m = OFF.map((re) => s.match(re)).find(Boolean);
    if (m) {
      off = amount(m[1]);
      // "One-third of the marks for the question will be deducted."
      part = off < 1 && /of\s+the\s+(?:total\s+)?marks?/i.test(s);
    }
  }
  return { marks: marks && marks <= 100 ? marks : undefined, off: off !== undefined && off < 100 ? off : undefined, part };
};

const durationIn = (s: string) => {
  const m = s.match(/(?:time|duration)\b[^\d\n]{0,25}?(\d{1,3}(?:\.\d+)?|½|\b(?:one|two|three|four|five)\b)\s*(?:(\d)\/(\d)\s*)?(hours?|hrs?\.?|minutes?|mins?\.?)(?:[\s,&]*(?:and\s+)?(\d{1,2})\s*(?:minutes?|mins?))?/i);
  if (!m || !m[1]) return null;
  const main = (WORDS[m[1].toLowerCase()] ?? Number(m[1])) + (m[2] ? Number(m[2]) / Number(m[3]) : 0);
  const total = Math.round(/^h/i.test(m[4]) ? main * 60 + Number(m[5] ?? 0) : main);
  return total >= 1 && total <= 600 ? total : null;
};

/* ---------- one question ---------- */

/** Joins wrapped lines again, and keeps the breaks that mean something: numbered statements, lists, tables. */
const reflow = (s: string) => {
  let out = '', table = false;
  for (const raw of s.split('\n')) {
    const line = raw.replace(/\t/g, '   ').trim();
    if (!line) continue;
    const keep = /^(?:\(?(?:\d{1,2}|[ivxIVX]{1,4}|[A-Ea-e])[.)]\s|[•●▪–-]\s|(?:Statements?|Assertion|Reason|Conclusions?|List|Column|Codes?|Note|OR)\b)/.test(line) || raw.includes('\t');
    if (!out) out = line;
    else if (keep || table || /:$/.test(out)) out += `\n${line}`;
    else if (/[a-z]-$/.test(out) && /^[a-z]/.test(line)) out = out.slice(0, -1) + line;
    else out += ` ${line}`;
    table = raw.includes('\t');
  }
  return out.trim();
};

const ANSWER = /(?:^|[\n\t])[ ]*\[?(?:(?:correct|right)\s+)?(?:answer|ans|(?:correct|right)\s+option)\b(?:\s*(?:key|is))?(?:\s*[.:\-–=]+\s*|\s+(?=[([]\s*[A-Ha-h1-8]\s*[)\]]))/i;
const EXPLAIN = /(?:^|[\n\t])[ ]*(?:explanations?|solutions?|sol|rationale)\s*[.:\-–]+\s*/i;
const TASK = /^(?:explain|describe|define|discuss|calculate|find|prove|state|what|why|how|write|derive|draw|show|give|list|name|differentiate|distinguish|compare|evaluate|solve|mention|justify|determine|obtain|analy[sz]e|identify|which)\b/i;
const FIGURE = /\b(?:(?:given|following|adjoining|adjacent|below|above)\s+(?:\w+\s+)?(?:figure|fig|diagram|graph|map|image|picture|circuit|chart)|(?:figure|diagram|graph|map|image|picture|circuit|chart)s?\s+(?:is\s+|are\s+)?(?:given|shown|below|above)|in\s+the\s+(?:figure|diagram)|as\s+shown|shown\s+in\s+(?:the\s+)?fig)/i;
const OWN_MARKS = /\s*(?:[([]\s*(\d{1,2}(?:\.\d+)?)\s*(?:marks?|m)\s*[)\]]|\t\s*(\d{1,2})\s*marks?(?=\s*$)|\[\s*(\d{1,2})\s*\](?=\s*$)|\t\s*\((\d{1,2})\)(?=\s*$))/i;

const readBlock = (number: number, source: string) => {
  let text = source, answer = '', explanation = '';
  const e = text.match(EXPLAIN);
  if (e && e.index! > 0) { explanation = text.slice(e.index! + e[0].length); text = text.slice(0, e.index); }
  const a = text.match(ANSWER);
  if (a && a.index! > 0) { answer = text.slice(a.index! + a[0].length); text = text.slice(0, a.index); }

  let found = findOptions(text);
  const cut = (f: Found) => f.starts.map((s, i) => text.slice(s.to, f.starts[i + 1]?.from ?? text.length));
  let options = found ? cut(found).map((o) => flat(o).replace(/[;,]$/, '')) : [];
  // "(a) Explain … (b) Derive …" are parts of a written question, not choices.
  if (options.filter((o) => TASK.test(o)).length >= 2 || (options.length && options.every((o) => o.endsWith('?')))) { found = null; options = []; }
  let stem = found ? text.slice(0, found.starts[0].from) : text;

  const own = stem.match(OWN_MARKS);
  const marks = own ? Number(own[1] ?? own[2] ?? own[3] ?? own[4]) : undefined;
  if (own) stem = stem.slice(0, own.index) + stem.slice(own.index! + own[0].length);

  // "(b) Because …": the rest of the answer line explains it.
  const first = answer.match(/^[([]?\s*([A-Ha-h1-8](?:\s*(?:[,&/]|and)\s*[([]?[A-Ha-h1-8][)\]]?)*)\s*(?:[)\]]|(?=[\s.:\-–]|$))[\s.:\-–]*([\s\S]*)$/);
  if (options.length && first) {
    const rest = first[2].trim();
    if (rest && !explanation && flat(rest).length > 20) explanation = rest;
    answer = first[1].replace(/[()[\]]/g, '');
  }
  return { number, stem: reflow(stem), options, labels: found?.labels ?? ('letter' as const), answer: flat(options.length ? answer.split('\n')[0] : answer), explanation: reflow(explanation), marks };
};

/* ---------- the whole paper ---------- */

export const readPaper = (lines: Line[], fileName = ''): ReadPaper => {
  const { body, key } = splitKey(lines);
  const starts = pickStarts(body);
  const before = body.slice(0, starts[0]?.at ?? 0);
  const front = before.map((l) => l.text).join('\n');

  // The biggest letters near the top, else the name of the file.
  const biggest = before.filter((l) => /[A-Za-z]{3}/.test(l.text) && l.text.length <= 100 && !isHeading(l.text) && !DIRECTIONS.test(l.text) && !/\b(?:time|marks|duration|roll|name)\b\s*[:.\-]/i.test(l.text))
    .reduce<Line | null>((best, l) => (!best || l.size > best.size + 0.5 ? l : best), null);
  const title = flat(biggest?.text ?? '') || flat(fileName.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ')) || 'Imported exam';

  type Section = { title: string; subject: string; about: string; questions: (ReturnType<typeof readBlock> & { doubts: Doubt[]; run: number })[] };
  const sections: Section[] = [];
  let passage: { text: string; from: number; to: number; certain: boolean } | null = null;

  /** Lines between two questions, or before the first: a new section, directions, a passage. */
  const between = (tail: string[], next: number) => {
    const at = tail.findIndex(isHeading);
    if (at >= 0) {
      let name = flat(tail[at]), subject = subjectIn(name);
      const under = flat(tail[at + 1] ?? '');
      if (!subject && subjectIn(under)) { subject = subjectIn(under); name = `${name}: ${subject}`; }
      sections.push({ title: titleCase(name).slice(0, 120), subject: titleCase(subject), about: tail.slice(at).join('\n'), questions: [] });
    }
    const p = tail.findIndex((s) => DIRECTIONS.test(s) || PASSAGE.test(s));
    if (p < 0) { if (at >= 0) passage = null; return; }
    const words = tail.slice(p).filter((s) => !isHeading(s)).join('\n');
    const range = words.slice(0, 300).match(/(\d{1,3})\s*(?:[-–—]|to|and|&)\s*(?:Q\s*\.?\s*)?(\d{1,3})/i);
    const inRange = range && Number(range[1]) <= next && Number(range[2]) >= next && Number(range[2]) - Number(range[1]) < 30;
    passage = { text: reflow(words), from: next, to: inRange ? Number(range![2]) : next, certain: !!inRange };
    // Short general instructions before the first question are about the paper, not about that question.
    if (!inRange && (!sections.some((s) => s.questions.length) || passage.text.length < 120)) passage = null;
  };

  let run = 0;
  const seen = new Set<number>();
  between(before.map((l) => l.text), starts[0]?.n ?? 1);
  if (!sections.length) sections.push({ title: 'Section 1', subject: '', about: '', questions: [] });
  starts.forEach((s, i) => {
    const block = [s.rest, ...body.slice(s.at + 1, starts[i + 1]?.at ?? body.length).map((l) => l.text)];
    // What follows the options but belongs to the next question.
    const end = block.findIndex((t, k) => k > 0 && (isHeading(t) || /^directions?\b/i.test(t) || /^\**\s*(?:end of (?:the )?(?:paper|section|questions?)|space for rough work|rough work)/i.test(t) ||
      ((PASSAGE.test(t) || DIRECTIONS.test(t)) && !!findOptions(block.slice(0, k).join('\n')))));
    const own = end > 0 ? block.slice(0, end) : block;
    const q = readBlock(s.n, own.join('\n'));
    const doubts: Doubt[] = [];
    if (seen.has(s.n)) { run++; seen.clear(); }
    const last = i ? starts[i - 1].n : 0;
    if (s.n > last + 1 && i) doubts.push('number');
    seen.add(s.n);
    if (passage && s.n >= passage.from && s.n <= passage.to) {
      if (q.stem.length + passage.text.length < 4900) q.stem = `${passage.text}\n\n${q.stem}`;
      else doubts.push('passage');
      if (!passage.certain) doubts.push('passage');
    }
    if (FIGURE.test(q.stem)) doubts.push('figure');
    sections[sections.length - 1].questions.push({ ...q, doubts, run });
    if (end > 0 && starts[i + 1]) between(block.slice(end), starts[i + 1].n);
  });

  const real = sections.filter((s) => s.questions.length);
  const questions = real.flatMap((s) => s.questions);
  // Answers from the key, matched to the sections when each is numbered from 1.
  const keys = readKey(key);
  const runs = run + 1;
  const entryFor = (q: { run: number; number: number }): KeyEntry => {
    const from = keys.length === runs ? [keys[q.run]] : runs === 1 ? keys : [];
    const entries = from.map((k) => k.get(q.number)).filter((e): e is KeyEntry => !!e);
    return { answer: entries.find((e) => e.answer)?.answer ?? '', note: entries.find((e) => e.note)?.note ?? '' };
  };

  const counts = questions.filter((q) => q.options.length).map((q) => q.options.length);
  const usual = [...new Set(counts)].sort((x, y) => counts.filter((c) => c === y).length - counts.filter((c) => c === x).length)[0];
  const general = marksIn(front);
  const about = real.map((s) => {
    const m = marksIn(s.about);
    // "20 × 1 = 20"
    const sum = s.about.match(/(\d{1,3})\s*[×xX*]\s*(\d{1,2}(?:\.\d+)?)\s*=\s*(\d{1,3})/);
    if (!m.marks && sum && Number(sum[1]) * Number(sum[2]) === Number(sum[3])) m.marks = Number(sum[2]) === s.questions.length && Number(sum[1]) !== s.questions.length ? Number(sum[1]) : Number(sum[2]);
    return m;
  });
  // Only the total is printed: shared equally when that comes out even.
  const total = Number(front.match(/\b(?:max(?:imum)?\.?|total|full)\s*marks?\b\s*[:.\-–=]*\s*(\d{1,3})\b/i)?.[1] ?? 0);
  const nothing = !general.marks && about.every((m) => !m.marks) && questions.every((q) => q.marks === undefined);
  const share = nothing && total && questions.length && Number.isInteger((total / questions.length) * 2) ? total / questions.length : undefined;

  return {
    title: title.slice(0, 150),
    durationMinutes: durationIn(front),
    sections: real.map((s, i) => ({
      title: s.title, subject: s.subject.slice(0, 60),
      questions: s.questions.map((q) => {
        const fromKey = entryFor(q);
        const answer = q.answer || fromKey.answer;
        const note = q.explanation || reflow(fromKey.note);
        const choice = q.options.length >= 2;
        const correct = choice ? toLetters(answer || flat(fromKey.note), q.options, q.labels) : [];
        const marks = round2(Math.min(100, q.marks || about[i].marks || general.marks || share || 1));
        const rule = about[i].off !== undefined ? about[i] : general;
        const off = (rule.off ?? 0) * (rule.part ? marks : 1);
        const doubts = new Set(q.doubts);
        if (choice && (q.options.length !== usual || q.options.some((o) => !o) || new Set(q.options.map((o) => o.toLowerCase())).size < q.options.length)) doubts.add('options');
        // Something that is not part of the last option has run into it.
        const ends = q.options.map((o) => o.length);
        if (choice && ends[ends.length - 1] > 150 && ends[ends.length - 1] > 4 * Math.max(...ends.slice(0, -1))) doubts.add('options');
        if (/[\ufffd\ue000-\uf8ff]/.test(q.stem + q.options.join(''))) doubts.add('characters');
        if (!q.stem) doubts.add('characters');
        return {
          number: q.number,
          type: !choice ? 'DESCRIPTIVE' as const : correct.length > 1 ? 'MULTIPLE_CORRECT' as const : 'SINGLE_CORRECT' as const,
          text: q.stem.slice(0, 5000), options: choice ? q.options.map((o) => o.slice(0, 1000)) : [], correct, marks,
          negativeMarks: choice ? round2(Math.min(marks, off)) : 0,
          explanation: choice ? note.slice(0, 5000) : '',
          modelAnswer: choice ? '' : [answer, note].filter(Boolean).join('\n').slice(0, 10000),
          doubts: [...doubts]
        };
      })
    }))
  };
};
