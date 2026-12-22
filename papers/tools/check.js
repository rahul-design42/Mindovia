// Checks the papers: complete, answers possible, pictures there, and every formula drawable by the app's own code.
// node papers/tools/check.js [file…]
const fs = require('fs');
const path = require('path');
const Module = require('module');

const root = path.join(__dirname, '..');
const front = path.join(root, '..', 'frontend');
const needFront = Module.createRequire(path.join(front, 'package.json'));
const ts = needFront('typescript');
const layoutFile = path.join(front, 'src/ui/maths/layout.ts');
const compiled = new Module(layoutFile);
compiled.filename = layoutFile;
compiled.paths = Module._nodeModulePaths(path.dirname(layoutFile));
compiled._compile(ts.transpileModule(fs.readFileSync(layoutFile, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, layoutFile);
const { partsOf, layout } = compiled.exports;

const TYPES = ['SINGLE_CORRECT', 'MULTIPLE_CORRECT', 'NUMERIC', 'DESCRIPTIVE'];
const KEYS = 'ABCDEFGH';
const SUBJECTS = {
  CSE: ['General Aptitude', 'Engineering Mathematics', 'Discrete Mathematics', 'Digital Logic', 'Computer Organization and Architecture', 'Programming and Data Structures', 'Algorithms',
    'Theory of Computation', 'Compiler Design', 'Operating Systems', 'Databases', 'Computer Networks', 'Software Engineering and Web Technologies'],
  DA: ['General Aptitude', 'Probability and Statistics', 'Linear Algebra', 'Calculus and Optimization', 'Programming, Data Structures and Algorithms', 'Database Management and Warehousing',
    'Machine Learning', 'Artificial Intelligence'],
  EC: ['General Aptitude', 'Engineering Mathematics', 'Networks, Signals and Systems', 'Electronic Devices', 'Analog Circuits', 'Digital Circuits', 'Control Systems', 'Communications', 'Electromagnetics'],
  EE: ['General Aptitude', 'Engineering Mathematics', 'Electric Circuits', 'Electromagnetic Fields', 'Signals and Systems', 'Electrical Machines', 'Power Systems', 'Control Systems',
    'Electrical and Electronic Measurements', 'Analog and Digital Electronics', 'Power Electronics'],
  ME: ['General Aptitude', 'Engineering Mathematics', 'Engineering Mechanics', 'Mechanics of Materials', 'Theory of Machines and Vibrations', 'Machine Design', 'Fluid Mechanics', 'Heat Transfer',
    'Thermodynamics and Applications', 'Materials and Manufacturing', 'Industrial Engineering'],
  CE: ['General Aptitude', 'Engineering Mathematics', 'Structural Engineering', 'Geotechnical Engineering', 'Water Resources Engineering', 'Environmental Engineering', 'Transportation Engineering',
    'Geomatics Engineering', 'Construction Materials and Management'],
  CH: ['General Aptitude', 'Engineering Mathematics', 'Process Calculations and Thermodynamics', 'Fluid Mechanics and Mechanical Operations', 'Heat Transfer', 'Mass Transfer',
    'Chemical Reaction Engineering', 'Instrumentation and Process Control', 'Plant Design and Economics', 'Chemical Technology'],
  IN: ['General Aptitude', 'Engineering Mathematics', 'Electricity and Magnetism', 'Electrical Circuits and Machines', 'Signals and Systems', 'Control Systems', 'Analog Electronics', 'Digital Electronics',
    'Measurements', 'Sensors and Industrial Instrumentation', 'Communication and Optical Instrumentation'],
  BT: ['General Aptitude', 'Engineering Mathematics', 'General Biotechnology', 'Recombinant DNA Technology', 'Plant and Animal Biotechnology', 'Bioprocess Engineering and Process Biotechnology',
    'Bioinformatics', 'Immunology', 'Chemistry'],
  AE: ['General Aptitude', 'Engineering Mathematics', 'Flight Mechanics', 'Space Dynamics', 'Aerodynamics', 'Structures', 'Propulsion'],
  'PRELIMS-GS1': ['History and Culture', 'Geography', 'Polity and Governance', 'Economy', 'Environment and Ecology', 'Science and Technology', 'International Relations', 'Current Affairs'],
  'PRELIMS-CSAT': ['Reading Comprehension', 'Logical Reasoning', 'Quantitative Aptitude', 'Data Interpretation', 'Decision Making'],
  'MAINS-ESSAY': ['Essay'],
  'MAINS-GS1': ['History and Culture', 'Indian Society', 'Geography'],
  'MAINS-GS2': ['Polity and Governance', 'Social Justice', 'International Relations'],
  'MAINS-GS3': ['Economy', 'Agriculture', 'Science and Technology', 'Environment and Ecology', 'Disaster Management', 'Internal Security'],
  'MAINS-GS4': ['Ethics and Integrity', 'Case Studies'],
  'MAINS-ENGLISH': ['Essay', 'Comprehension', 'Precis', 'Translation', 'Grammar and Usage'],
  'MAINS-HINDI': ['Essay', 'Comprehension', 'Precis', 'Translation', 'Grammar and Usage'],
};
const find = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (e.name === 'tools' ? [] : find(path.join(dir, e.name))) : e.name.endsWith('.json') ? [path.join(dir, e.name)] : []);

function check(file) {
  const bad = [], count = { questions: 0, answered: 0, cancelled: 0, pictures: 0, formulas: 0, notes: 0 };
  let paper;
  try { paper = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { bad: [`not JSON: ${e.message}`], count }; }
  const say = (where, what) => bad.push(`${where}: ${what}`);
  const pictures = path.join(path.dirname(file), path.basename(file, '.json'));
  const used = new Set();
  const picture = (where, name) => {
    count.pictures++;
    used.add(name);
    if (!fs.existsSync(path.join(pictures, name))) say(where, `picture ${name} is missing`);
  };
  const words = (where, text) => {
    if (typeof text !== 'string' || !text.trim()) return say(where, 'empty text');
    const pieces = text.split('```');
    if (pieces.length % 2 === 0) say(where, 'code block not closed');
    pieces.forEach((piece, i) => {
      if (i % 2) return;
      if (/[\u0000-\u0008\u000b-\u001f\ufffd\ue000-\uf8ff]/.test(piece)) say(where, 'broken characters');
      for (const p of partsOf(piece)) {
        if ('tex' in p) {
          count.formulas++;
          if (!layout(p.tex, p.display)) say(where, `formula cannot be drawn: ${p.raw}`);
          if (/\\[hv]?phantom\b/.test(p.tex)) say(where, `the app shows what \\phantom should hide: ${p.raw}`);
        } else {
          if (/(?<!\\)\$/.test(p.text)) say(where, `stray $ in "${p.text.trim().slice(0, 60)}"`);
          if (/\\(frac|sqrt|sum|begin|end|text|le|ge|times|cdot|log|alpha|beta|in|to|rightarrow)\b/.test(p.text)) say(where, `LaTeX outside $: "${p.text.trim().slice(0, 60)}"`);
        }
      }
    });
  };
  for (const k of ['schemaVersion', 'id', 'exam', 'branch', 'year', 'title', 'durationMinutes', 'totalMarks', 'totalQuestions', 'source', 'sections']) if (paper[k] === undefined) say('paper', `${k} is missing`);
  const id = path.relative(root, file).replace(/\.json$/, '').split(path.sep).join('-');
  if (paper.id !== id) say('paper', `id should be ${id}`);
  const official = ['official', 'provisional'].includes(paper.source?.answerKey);
  if (!official && !['missing', 'none'].includes(paper.source?.answerKey)) say('paper', 'source.answerKey must be official, provisional, missing or none');
  if (paper.instructions !== undefined) {
    if (!Array.isArray(paper.instructions)) say('paper', 'instructions must be an array of strings');
    else paper.instructions.forEach((line, i) => words(`instructions[${i}]`, line));
  }
  const passages = new Map((paper.passages ?? []).map((p) => [p.id, 0]));
  for (const p of paper.passages ?? []) { words(`passage ${p.id}`, p.text); if (p.image) picture(`passage ${p.id}`, p.image); }
  let marks = 0;
  for (const s of paper.sections ?? []) {
    if (s.attempt !== undefined) marks += s.attempt * (s.questions[0]?.marks ?? 0);
    let last = 0, lastPart = '';
    if (s.attempt !== undefined) {
      const each = new Set(s.questions.map((q) => q.marks));
      if (!Number.isInteger(s.attempt) || s.attempt < 1 || s.attempt >= s.questions.length || each.size !== 1) say(s.title, 'attempt needs questions of equal marks and must be fewer than all');
    }
    for (const q of s.questions) {
      const where = `${s.title} Q${q.number}${q.part ?? ''}`;
      count.questions++;
      if (s.attempt === undefined) marks += q.marks ?? 0;
      const nextPart = q.part && q.number === last && q.part.charCodeAt(0) === lastPart.charCodeAt(0) + 1;
      if (q.number !== last + 1 && last && !nextPart) say(where, `comes after Q${last}${lastPart}`);
      if (q.part !== undefined && (!/^[a-z]$/.test(q.part) || (q.number !== last && q.part !== 'a'))) say(where, `part ${q.part}`);
      last = q.number;
      lastPart = q.part ?? '';
      if (q.type === 'DESCRIPTIVE' ? paper.source?.answerKey !== 'none' || q.answer !== null : paper.source?.answerKey === 'none') say(where, 'written answers go with answerKey none and answer null, and only they');
      if (q.wordLimit !== undefined && !(Number.isInteger(q.wordLimit) && q.wordLimit > 0)) say(where, 'wordLimit');
      if (!TYPES.includes(q.type)) say(where, `type ${q.type}`);
      words(where, q.text);
      if (q.image) picture(where, q.image);
      const keys = [...new Set([...Object.keys(q.options ?? {}), ...Object.keys(q.optionImages ?? {})])].sort();
      for (const [k, v] of Object.entries(q.options ?? {})) words(`${where} (${k})`, v);
      for (const [k, v] of Object.entries(q.optionImages ?? {})) picture(`${where} (${k})`, v);
      const texts = Object.values(q.options ?? {}).map((t) => String(t).trim());
      if (!Object.keys(q.optionImages ?? {}).length && new Set(texts).size !== texts.length && !q.note) say(where, 'two options are the same (add a note if printed so)');
      if (['NUMERIC', 'DESCRIPTIVE'].includes(q.type) ? keys.length : keys.length < 2 || keys.join('') !== KEYS.slice(0, keys.length)) say(where, `options ${keys.join('') || 'none'}`);
      if (typeof q.marks !== 'number' || typeof q.negativeMarks !== 'number') say(where, 'marks');
      if (q.type !== 'SINGLE_CORRECT' && q.negativeMarks) say(where, 'negative marks on a type that has none');
      if (!q.subject || !q.topic) say(where, 'subject or topic is missing');
      else if (SUBJECTS[paper.branch] && !SUBJECTS[paper.branch].includes(q.subject)) say(where, `subject ${q.subject}`);
      if (q.passage) passages.has(q.passage) ? passages.set(q.passage, 1) : say(where, `passage ${q.passage} is missing`);
      if (q.note) count.notes++;
      if (q.cancelled) { count.cancelled++; if (q.answer !== null) say(where, 'cancelled, but has an answer'); continue; }
      if (q.answer === null) { if (official) say(where, 'no answer, though the paper has an official key'); continue; }
      if (!official) say(where, 'has an answer, though there is no official key');
      count.answered++;
      for (const answer of [q.answer, ...(q.alsoAccepted ?? [])]) {
        const parts = String(answer).split(',');
        if (q.type === 'NUMERIC') {
          if (parts.length > 2 || parts.some((n) => !/^-?\d+(\.\d+)?$/.test(n)) || (parts.length === 2 && +parts[0] >= +parts[1])) say(where, `answer ${answer}`);
        } else if (parts.some((k) => !keys.includes(k)) || [...parts].sort().join() !== parts.join() || new Set(parts).size !== parts.length || (q.type === 'SINGLE_CORRECT' && parts.length !== 1)) say(where, `answer ${answer}`);
      }
    }
  }
  for (const [p, seen] of passages) if (!seen) say(`passage ${p}`, 'no question uses it');
  if (count.questions !== paper.totalQuestions) say('paper', `${count.questions} questions, should be ${paper.totalQuestions}`);
  if (Math.abs(marks - paper.totalMarks) > 0.01) say('paper', `marks add up to ${marks}, should be ${paper.totalMarks}`);
  if (fs.existsSync(pictures)) for (const f of fs.readdirSync(pictures)) if (!used.has(f)) say('pictures', `${f} is not used`);
  return { bad, count };
}

const files = process.argv.length > 2 ? process.argv.slice(2).map((f) => path.resolve(f)) : find(root).sort();
let wrong = 0;
for (const f of files) {
  const { bad, count } = check(f);
  wrong += bad.length;
  console.log(`${bad.length ? 'BAD' : 'ok '} ${path.relative(root, f)}  ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  for (const b of bad) console.log(`     ${b}`);
}
process.exit(wrong ? 1 : 0);
