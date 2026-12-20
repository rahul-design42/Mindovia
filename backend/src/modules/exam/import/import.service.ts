import ApiError from '../../../utils/ApiError';
import { ExamEngine } from '../services/exam-engine.service';
import { readPaper } from './paper-reader';
import { readPdf } from './pdf-lines';

const MOST_QUESTIONS = 300;
const MOST_SECTIONS = 20;

// Reading a paper keeps the server busy, so papers are read one at a time.
let queue: Promise<unknown> = Promise.resolve();

/** A PDF of a question paper → a private draft exam of the person who sent it. */
export const importPaper = async (userId: string, file?: Express.Multer.File) => {
  if (!file) throw new ApiError(400, 'Choose a PDF first.');
  // Multer reads names as Latin-1, which spoils names in other scripts.
  const name = Buffer.from(file.originalname, 'latin1').toString('utf8');
  const turn = queue.then(async () => readPaper(await readPdf(file.buffer), name));
  queue = turn.catch(() => undefined);
  const paper = await turn;
  const questions = paper.sections.flatMap((s) => s.questions);
  if (!questions.length) throw new ApiError(422, 'No numbered questions were found in this PDF.');
  if (questions.length > MOST_QUESTIONS) throw new ApiError(422, `This PDF has ${questions.length} questions. An exam can have up to ${MOST_QUESTIONS}.`);
  if (paper.sections.length > MOST_SECTIONS) {
    const rest = paper.sections.splice(MOST_SECTIONS - 1);
    paper.sections.push({ ...rest[0], questions: rest.flatMap((s) => s.questions) });
  }
  return ExamEngine.createFromPaper(userId, paper);
};
