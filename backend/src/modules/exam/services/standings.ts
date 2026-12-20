import ExamResult from '../models/ExamResult';
import InstitutionMember from '../../../models/InstitutionMember';

/*
 * Who stands where in an institution's exam. Worked out when asked for, so a corrected answer key, a mark given later
 * or a second attempt is always taken in.
 */

const round2 = (n: number) => Math.round(n * 100) / 100;
export type Standing = { rank: number; percentile: number; row: any };

/** Everyone whose attempt counts, best first. Someone from the staff who tried the exam is left out. */
export const standings = async (exam: any): Promise<Standing[]> => {
  const staff = new Set((await InstitutionMember.find({ institutionId: exam.institutionId, status: 'Active', role: { $ne: 'Student' } }).distinct('userId')).map(String));
  staff.add(String(exam.ownerId));
  const rows = (await ExamResult.find({ examId: exam._id, setAside: { $ne: true } }).lean<any[]>()).filter((r) => !staff.has(String(r.userId)));
  const sorted = rows.sort((a, b) => b.totalScore - a.totalScore || a.timeTakenSeconds - b.timeTakenSeconds);
  // The same marks give the same rank. Percentile: how many of every hundred have these marks or fewer.
  return sorted.map((row) => ({
    row, rank: 1 + sorted.filter((x) => x.totalScore > row.totalScore).length,
    percentile: round2((100 * sorted.filter((x) => x.totalScore <= row.totalScore).length) / sorted.length)
  }));
};

export const summaryOf = (list: Standing[]) => {
  const scores = list.map((s) => s.row.totalScore);
  const middle = [...scores].sort((a, b) => a - b);
  const half = middle.length >> 1;
  return !scores.length ? null : {
    of: scores.length, average: round2(scores.reduce((a, b) => a + b, 0) / scores.length), highest: middle[middle.length - 1], lowest: middle[0],
    median: middle.length % 2 ? middle[half] : round2((middle[half - 1] + middle[half]) / 2)
  };
};

/** One attempt among all. Null for staff who tried it, for someone alone, and while written answers wait to be marked. */
export const standingOf = async (exam: any, attemptId: unknown) => {
  const list = await standings(exam);
  const mine = list.find((s) => String(s.row.attemptId) === String(attemptId));
  if (!mine || list.length < 2 || list.some((s) => s.row.pendingEvaluation)) return null;
  const all = summaryOf(list)!;
  return { rank: mine.rank, of: all.of, percentile: mine.percentile, average: all.average, highest: all.highest };
};
