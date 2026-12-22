import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

/* The papers as they lie in the project (`papers/`). The upload script reads them here, and so does a server on a developer's computer. */

/** One line of the list of all papers. */
export type Entry = {
  id: string; title: string; exam: string; branch: string; year: number; set: number | null; language: string;
  questions: number; marks: number; minutes: number;
  /** official, provisional, missing (some or all answers) or none (a written paper). */
  answers: string;
  /** Changes with anything in the paper or its pictures. */
  hash: string;
  pictures: string[];
};

const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? (f.name === 'tools' ? [] : files(path.join(dir, f.name))) : f.name.endsWith('.json') ? [path.join(dir, f.name)] : []);

export const readFolder = (dir: string) => {
  const papers = new Map<string, { entry: Entry; json: string; folder: string }>();
  for (const file of files(dir).sort()) {
    const paper = JSON.parse(fs.readFileSync(file, 'utf8'));
    const json = JSON.stringify(paper);
    const folder = file.replace(/\.json$/, '');
    const pictures = fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => f.endsWith('.png')).sort() : [];
    const hash = crypto.createHash('sha256').update(json);
    for (const p of pictures) hash.update(p).update(fs.readFileSync(path.join(folder, p)));
    papers.set(paper.id, {
      json, folder,
      entry: {
        id: paper.id, title: paper.title, exam: paper.exam, branch: paper.branch, year: paper.year, set: paper.set ?? null, language: paper.language,
        questions: paper.totalQuestions, marks: paper.totalMarks, minutes: paper.durationMinutes, answers: paper.source?.answerKey ?? 'missing',
        hash: hash.digest('hex').slice(0, 16), pictures
      }
    });
  }
  return papers;
};
