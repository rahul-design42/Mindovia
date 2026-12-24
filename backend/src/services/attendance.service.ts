import mongoose from 'mongoose';
import ExcelJS from 'exceljs';
import AcademicCalendar from '../models/AcademicCalendar';
import Attendance, { type Mark } from '../models/Attendance';
import AuditLog from '../models/AuditLog';
import Class from '../models/Class';
import Institution from '../models/Institution';
import InstitutionMember from '../models/InstitutionMember';
import User from '../models/User';
import ApiError from '../utils/ApiError';
import { addDays, dayOf, dayText, monthOf, readDay, startOf } from '../utils/day';
import { csv } from '../utils/download';
import { memberWith } from '../utils/membership';
import { NotifyService } from './notify.service';

/*
 * Attendance. The institution's authorised people (permission 'attendance.manage') choose whether a class is marked
 * once a day or in each subject, below what percentage a student counts as short, and whether leave counts as absence.
 * The class teacher marks the day, a subject's teacher their subject, and may correct it the same day.
 * Any other day is for those with the permission. Every correction is kept. Holidays of the calendar are not counted.
 */

const same = (a: unknown, b: unknown) => String(a) === String(b);
const MARKS: Mark[] = ['P', 'A', 'L', 'E'];
const WORD: Record<Mark, string> = { P: 'present', A: 'absent', L: 'late', E: 'on leave' };
type Rules = { by: 'day' | 'subject'; low: number; leaveCounts: boolean };
const rulesOf = (institution: any): Rules => ({
  by: institution.settings?.attendance?.by === 'subject' ? 'subject' : 'day',
  low: institution.settings?.attendance?.low ?? 75,
  leaveCounts: !!institution.settings?.attendance?.leaveCounts
});

type Count = { P: number; A: number; L: number; E: number };
const none = (): Count => ({ P: 0, A: 0, L: 0, E: 0 });
/** Late is there. Null when there is nothing to count. */
const percentOf = (n: Count, rules: Rules) => {
  const of = n.P + n.L + n.A + (rules.leaveCounts ? n.E : 0);
  return of ? Math.round(((n.P + n.L) / of) * 1000) / 10 : null;
};

/** The holidays of an institution between two days: day -> name. */
const holidays = async (institutionId: unknown, from: string, to: string) => {
  const found = await AcademicCalendar.find({
    institutionId, eventType: 'Holiday', date: { $lt: startOf(addDays(to, 1)) },
    $or: [{ date: { $gte: startOf(from) } }, { endDate: { $gte: startOf(from) } }]
  });
  const days = new Map<string, string>();
  for (const h of found) {
    const last = h.endDate && h.endDate > h.date ? dayOf(h.endDate) : dayOf(h.date);
    for (let d = dayOf(h.date); d <= last && days.size < 800; d = addDays(d, 1)) if (d >= from && d <= to) days.set(d, h.title);
  }
  return days;
};
/** The sheets of some classes that count, between two days. */
const sheetsOf = async (institutionId: unknown, filter: object, from = '0000-01-01', to = '9999-12-31') => {
  const list: any[] = await Attendance.find({ institutionId, day: { $gte: from, $lte: to }, ...filter }).sort({ day: 1 }).lean();
  if (!list.length) return [];
  const off = await holidays(institutionId, list[0].day, list[list.length - 1].day);
  return list.filter((s) => !off.has(s.day));
};

const openClass = async (classId: unknown, userId: string) => {
  const cls = mongoose.isValidObjectId(String(classId)) ? await Class.findById(classId) : null;
  if (!cls) throw new ApiError(404, 'Class not found');
  const { institution, member, can, viewer } = await memberWith(cls.institutionId, userId);
  const manage = can('attendance.manage');
  const isDelegate = member.role === 'Student';
  const own = !isDelegate && (same(cls.teacherId, userId) || can('classes.all') || manage);
  const teaches = !isDelegate
    ? cls.subjects.filter((s: any) => same(s.teacherId, userId))
    : cls.subjects.filter((s: any) => (s.attendanceDelegates ?? []).some((d: unknown) => same(d, userId)));
  if (!own && !teaches.length) throw new ApiError(403, 'Only the teachers or assigned students see its attendance');
  return { cls, institution, rules: rulesOf(institution), manage, own, teaches, isDelegate, open: institution.status === 'Active' && !viewer };
};
/** What there is to mark in a class: each subject, or the day. A class without subjects is always marked by the day. */
/** Per-class override (`cls.attendanceBy`) wins over the institution default (`rules.by`). */
const classMode = (cls: any, rules: Rules): 'day' | 'subject' =>
  cls.attendanceBy === 'subject' ? 'subject' : cls.attendanceBy === 'class' ? 'day' : rules.by;
const slotsOf = (cls: any, rules: Rules) =>
  classMode(cls, rules) === 'subject' && cls.subjects.length
    ? cls.subjects.map((s: any) => ({ subjectId: String(s._id), subject: s.name, teacherId: s.teacherId }))
    : [{ subjectId: '', subject: '', teacherId: cls.teacherId }];

/** All current student IDs in a class (both registered accounts and name-only guest students). */
const allClassStudentIds = (cls: any): string[] => [
  ...cls.students.map(String),
  ...(cls.guestStudents ?? []).map((g: any) => String(g._id)),
];

/**
 * Who is currently enrolled in an attendance slot:
 * - Whole-class/day slot or core subject: every student in the class (registered + name-only).
 * - Elective subject: only `subject.students` who are still in the class.
 * - Removed/historical subject not found on `cls.subjects`: none (saved marks still appear with `left: true`).
 */
const enrolledIdsFor = (cls: any, subjectId: string): string[] => {
  const classSet = new Set<string>(allClassStudentIds(cls));
  if (!subjectId) return [...classSet];
  const subject = cls.subjects.find((s: any) => same(s._id, subjectId));
  if (!subject) return [];
  if (subject.mode === 'elective') {
    return (subject.students ?? []).map(String).filter((id: string) => classSet.has(id));
  }
  return [...classSet];
};

const minFor = (cls: any, rules: Rules, subjectId?: string): number => {
  if (subjectId) {
    const sub = cls.subjects.find((s: any) => same(s._id, subjectId));
    if (typeof sub?.minAttendance === 'number') return sub.minAttendance;
  }
  if (typeof cls.minAttendance === 'number') return cls.minAttendance;
  return rules.low;
};

export const AttendanceService = {
  rulesOf,

  async saveRules(institutionId: string, userId: string, body: any) {
    const { institution } = await memberWith(institutionId, userId, 'attendance.manage');
    const now = rulesOf(institution);
    const low = body.low === undefined ? now.low : Number(body.low);
    if (!Number.isInteger(low) || low < 0 || low > 100) throw new ApiError(400, 'Give a percentage from 0 to 100');
    if (body.by !== undefined && !['day', 'subject'].includes(body.by)) throw new ApiError(400, 'Choose how attendance is taken');
    const next: Rules = { by: body.by ?? now.by, low, leaveCounts: typeof body.leaveCounts === 'boolean' ? body.leaveCounts : now.leaveCounts };
    await Institution.updateOne({ _id: institution._id }, { $set: { 'settings.attendance': next } });
    await AuditLog.create({ institutionId: institution._id, userId, action: 'UPDATE_ATTENDANCE_RULES', details: { from: now, to: next } });
    return next;
  },

  /** Sets the minimum attendance percentage for one class or one subject only. */
  async saveMin(classId: string, userId: string, body: any) {
    const { cls, manage, own, teaches, open } = await openClass(classId, userId);
    const subjectId = body.subjectId ? String(body.subjectId).trim() : '';
    if (!open) throw new ApiError(403, 'You cannot edit this institution');
    if (subjectId) {
      const sub: any = cls.subjects.find((s: any) => same(s._id, subjectId));
      if (!sub) throw new ApiError(404, 'Subject not found');
      if (!manage && !own && !teaches.some((s: any) => same(s._id, subjectId))) {
        throw new ApiError(403, 'Only the teacher or attendance manager can change this');
      }
      const low = Number(body.low);
      if (!Number.isInteger(low) || low < 0 || low > 100) throw new ApiError(400, 'Give a percentage from 0 to 100');
      sub.minAttendance = low;
      await cls.save();
      return { subjectId, low };
    }
    if (!manage && !own) {
      throw new ApiError(403, 'Only the class teacher or attendance manager can change this');
    }
    const low = Number(body.low);
    if (!Number.isInteger(low) || low < 0 || low > 100) throw new ApiError(400, 'Give a percentage from 0 to 100');
    cls.minAttendance = low;
    await cls.save();
    return { subjectId: null, low };
  },

  /** For staff: the classes they may look at, and what is still to be marked today. */
  async overview(institutionId: string, userId: string) {
    const { institution, member, can, viewer } = await memberWith(institutionId, userId);
    if (member.role === 'Student') throw new ApiError(403, 'Only staff see this');
    const rules = rulesOf(institution);
    const all = can('attendance.manage') || can('classes.all');
    const classes = await Class.find({ institutionId, ...(all ? {} : { $or: [{ teacherId: userId }, { 'subjects.teacherId': userId }] }) }).sort({ name: 1 });
    const today = dayOf();
    const taken: any[] = await Attendance.find({ classId: { $in: classes.map((k: any) => k._id) }, day: today }).lean();
    return {
      rules, manage: can('attendance.manage') && !viewer, today, holiday: (await holidays(institutionId, today, today)).get(today) ?? null,
      classes: classes.map((k: any) => {
        const mode = classMode(k, rules) === 'subject' ? 'subject' : 'class';
        return {
          _id: k._id,
          name: k.name,
          attendanceBy: mode,
          students: allClassStudentIds(k).length,
          slots: slotsOf(k, rules)
            .filter((s: any) => all || same(k.teacherId, userId) || same(s.teacherId, userId))
            .map((s: any) => {
              const sheet = taken.find((t) => same(t.classId, k._id) && String(t.subjectId ?? '') === s.subjectId);
              return {
                subjectId: s.subjectId,
                subject: s.subject,
                students: enrolledIdsFor(k, s.subjectId).length,
                mine: same(s.teacherId, userId),
                taken: !!sheet,
                away: sheet ? sheet.marks.filter((m: any) => m.mark === 'A').length : 0
              };
            })
        };
      })
    };
  },

  /** One sheet, or the empty one for a day not marked yet. */
  async sheet(classId: string, userId: string, dayWanted: unknown, subjectId: unknown) {
    const { cls, rules, manage, own, teaches, isDelegate, open } = await openClass(classId, userId);
    const today = dayOf();
    const day = dayWanted ? readDay(dayWanted) : today;
    if (isDelegate && day !== today) {
      throw new ApiError(403, 'Assigned students can only take attendance for today');
    }
    const wanted = String(subjectId ?? '');
    const slots = slotsOf(cls, rules).filter((s: any) => own || teaches.some((t: any) => same(t._id, s.subjectId)));
    const saved: any[] = await Attendance.find({ classId: cls._id, day }).lean();
    // A day marked before the institution changed how it takes attendance, or for a subject since removed, can still be read.
    const extra = own ? saved.filter((x) => !slots.some((s: any) => s.subjectId === String(x.subjectId ?? ''))).map((x) => ({ subjectId: String(x.subjectId ?? ''), subject: x.subject || 'Whole day', teacherId: null })) : [];
    const choices = [...slots, ...extra];
    const slot = choices.find((s: any) => s.subjectId === wanted) ?? (wanted ? null : choices.find((s: any) => same(s.teacherId, userId)) ?? choices[0]);
    if (!slot) throw new ApiError(wanted ? 404 : 403, wanted ? 'That subject is not yours to mark' : 'Attendance here is taken by the class teacher');
    const sheet = saved.find((x) => String(x.subjectId ?? '') === slot.subjectId);
    const enrolled = enrolledIdsFor(cls, slot.subjectId);
    const enrolledSet = new Set<string>(enrolled);
    const ids = new Set<string>([...enrolled, ...(sheet?.marks ?? []).map((m: any) => String(m.studentId))]);
    const changes = (sheet?.changes ?? []).slice(-60).reverse();
    const people: any[] = await User.find({ _id: { $in: [...ids, ...changes.map((x: any) => String(x.by)), ...(sheet ? [String(sheet.takenBy)] : [])] } }).select('displayName avatar').lean();
    const guestMap = new Map<string, string>((cls.guestStudents ?? []).map((g: any) => [String(g._id), g.name]));
    const nameOf = (id: unknown) => people.find((p) => same(p._id, id))?.displayName ?? guestMap.get(String(id)) ?? 'Someone who left';
    const holiday = (await holidays(cls.institutionId, day, day)).get(day) ?? null;
    const studentRows = [...ids].flatMap((id) => {
      const p = people.find((x) => same(x._id, id));
      const guestName = guestMap.get(id);
      if (!p && !guestName) return [];
      const mark = sheet?.marks.find((m: any) => same(m.studentId, id))?.mark ?? null;
      return [{
        _id: id,
        displayName: p ? p.displayName : guestName!,
        avatar: p?.avatar,
        guest: !p,
        mark,
        left: !enrolledSet.has(id)
      }];
    }).sort((a, b) => a.displayName.localeCompare(b.displayName));
    return {
      class: { _id: cls._id, name: cls.name, institutionId: cls.institutionId }, day, today, rules, manage, holiday,
      slots: choices.map((s: any) => ({ subjectId: s.subjectId, subject: s.subject })), subjectId: slot.subjectId, subject: slot.subject,
      canSave: open && !holiday && day <= today && (day === today || manage),
      canPickDay: !isDelegate,
      rev: sheet?.rev ?? 0, takenAt: sheet?.takenAt ?? null, takenBy: sheet ? nameOf(sheet.takenBy) : '',
      students: studentRows,
      changes: changes.map((x: any) => ({ by: nameOf(x.by), at: x.at, student: nameOf(x.studentId), from: x.from, to: x.to }))
    };
  },

  /** Saves a sheet. `marks` holds only those who were not simply present; `rev` is the sheet the teacher was looking at. */
  async save(classId: string, userId: string, body: any) {
    const now = await this.sheet(classId, userId, body.day, body.subjectId);
    if (now.holiday) throw new ApiError(400, `${dayText(now.day)} is a holiday: ${now.holiday}`);
    if (now.day > now.today) throw new ApiError(400, 'That day has not come yet');
    if (!now.canSave) throw new ApiError(403, 'Only those who manage attendance can change an earlier day');
    if (now.day < addDays(now.today, -400)) throw new ApiError(400, 'That day is too long ago');
    if (!now.students.length) throw new ApiError(400, now.subjectId ? 'This subject has no students yet' : 'This class has no students yet');
    const explicit = body.explicit === true;
    const given = body.marks && typeof body.marks === 'object' && !Array.isArray(body.marks) ? body.marks : {};
    for (const [id, mark] of Object.entries(given)) {
      if (!now.students.some((s) => s._id === id)) throw new ApiError(409, 'The students of this class have changed. Open it again.');
      if (!MARKS.includes(mark as Mark)) throw new ApiError(400, 'A student is present, absent, late or on leave');
    }
    if (explicit && !Object.keys(given).length) {
      throw new ApiError(400, 'Mark at least one student before saving');
    }
    const moved = new ApiError(409, 'Somebody else has just saved this. Open it again.');
    if (Number(body.rev) !== now.rev) throw moved;
    const marks = explicit
      ? now.students.filter((s) => given[s._id] !== undefined).map((s) => ({ studentId: s._id, mark: given[s._id] as Mark }))
      : now.students.map((s) => ({ studentId: s._id, mark: (given[s._id] ?? 'P') as Mark }));
    const markByStudent = new Map<string, Mark>(marks.map((m) => [m.studentId, m.mark]));
    const at = new Date();
    const key = { classId, day: now.day, subjectId: now.subjectId || null };
    const changed = now.rev
      ? now.students.flatMap((s) => {
          const next = markByStudent.get(s._id) ?? null;
          if (!next || next === s.mark) return [];
          return [{ by: userId, at, studentId: s._id, from: s.mark ?? '', to: next }];
        })
      : [];
    if (now.rev && !changed.length) return { rev: now.rev };
    if (now.rev) {
      const done = await Attendance.updateOne({ ...key, rev: now.rev }, { $set: { marks }, $push: { changes: { $each: changed } }, $inc: { rev: 1 } });
      if (!done.modifiedCount) throw moved;
    } else {
      try {
        await Attendance.create({ ...key, institutionId: now.class.institutionId, subject: now.subject, marks, takenBy: userId, takenAt: at });
      } catch (e: any) {
        if (e?.code === 11000) throw moved;
        throw e;
      }
    }
    // Somebody marked away hears of it, and so does somebody whose mark was put right.
    const about = [now.class.name, now.subject, now.day === now.today ? 'today' : dayText(now.day)].filter(Boolean).join(' · ');
    const tell = new Map<Mark, string[]>();
    for (const s of now.students) {
      const mark = markByStudent.get(s._id);
      if (!mark) continue;
      if (s.mark ? mark !== s.mark : mark !== 'P') tell.set(mark, [...(tell.get(mark) ?? []), s._id]);
    }
    const guestSet = new Set<string>(now.students.filter((s: any) => s.guest).map((s: any) => s._id));
    for (const [mark, ids] of tell) {
      const realIds = ids.filter((id) => !guestSet.has(id));
      if (!realIds.length) continue;
      await NotifyService.send(realIds, {
        kind: 'class', title: now.rev ? `Attendance changed to ${WORD[mark]}` : `Marked ${WORD[mark]}`, body: about,
        screen: 'attendanceRecord', params: { id: String(now.class.institutionId) }
      }, userId);
    }
    return { rev: now.rev + 1 };
  },

  /** Every student of a class (or one subject) with their count: for a month, a custom date range (from/to), or all time. */
  async report(classId: string, userId: string, month?: unknown, from?: unknown, to?: unknown, subjectId?: unknown) {
    const { cls, rules, manage, own, teaches, isDelegate, open } = await openClass(classId, userId);
    const wantedSubject = subjectId ? String(subjectId).trim() : '';
    let activeSubject: { _id: string; name: string } | null = null;
    if (wantedSubject) {
      const found = cls.subjects.find((s: any) => same(s._id, wantedSubject));
      if (!found) throw new ApiError(404, 'Subject not found');
      if (!own && !teaches.some((s: any) => same(s._id, wantedSubject))) {
        throw new ApiError(403, 'That subject is not yours to view');
      }
      activeSubject = { _id: String(found._id), name: found.name };
    }
    const scopedLow = minFor(cls, rules, wantedSubject || undefined);
    const scopedRules: Rules = { ...rules, low: scopedLow };
    const canEditMin = open && !isDelegate && (manage || own || (!!wantedSubject && teaches.some((s: any) => same(s._id, wantedSubject))));
    const customFrom = from ? readDay(from) : null;
    const customTo = to ? readDay(to) : null;
    const span = customFrom && customTo && customFrom <= customTo ? { from: customFrom, to: customTo } : monthOf(month);
    const sheetFilter = wantedSubject
      ? { classId: cls._id, subjectId: new mongoose.Types.ObjectId(wantedSubject) }
      : { classId: cls._id, ...(own ? {} : { subjectId: { $in: teaches.map((s: any) => s._id) } }) };
    const sheets = await sheetsOf(cls.institutionId, sheetFilter, span?.from, span?.to);
    const enrolledSeed = wantedSubject
      ? enrolledIdsFor(cls, wantedSubject)
      : own
        ? allClassStudentIds(cls)
        : [...new Set<string>(teaches.flatMap((s: any) => enrolledIdsFor(cls, String(s._id))))];
    const enrolledSet = new Set<string>(enrolledSeed);
    const count = new Map<string, Count>(enrolledSeed.map((s) => [s, none()]));
    for (const s of sheets) for (const m of s.marks) {
      const n = count.get(String(m.studentId)) ?? none();
      n[m.mark as Mark]++;
      count.set(String(m.studentId), n);
    }
    const people: any[] = await User.find({ _id: { $in: [...count.keys()] } }).select('displayName username avatar').lean();
    const guestMap = new Map<string, string>((cls.guestStudents ?? []).map((g: any) => [String(g._id), g.name]));
    const students = [...count.keys()].flatMap((id) => {
      const p = people.find((x) => same(x._id, id));
      const guestName = guestMap.get(id);
      if (!p && !guestName) return [];
      const n = count.get(id)!;
      const percent = percentOf(n, rules);
      return [{
        _id: id,
        displayName: p ? p.displayName : guestName!,
        username: p?.username ?? '',
        avatar: p?.avatar,
        guest: !p,
        ...n,
        percent,
        low: percent !== null && percent < scopedLow,
        left: !enrolledSet.has(id)
      }];
    }).sort((a, b) => Number(a.left) - Number(b.left) || a.displayName.localeCompare(b.displayName));
    const label = customFrom && customTo ? `${customFrom}_to_${customTo}` : span ? String(month) : null;
    const attendanceBy = classMode(cls, rules) === 'subject' ? 'subject' : 'class';
    const today = dayOf();
    const byDay = new Map<string, Record<string, Mark>>();
    for (const s of sheets) {
      const m: Record<string, Mark> = byDay.get(s.day) ?? {};
      for (const x of s.marks) m[String(x.studentId)] = x.mark as Mark;
      byDay.set(s.day, m);
    }
    const register: { day: string; taken: boolean; marks: Record<string, Mark> }[] = [];
    if (sheets.length) {
      const lastDay = today >= sheets[sheets.length - 1].day ? today : sheets[sheets.length - 1].day;
      const firstPossible = sheets[0].day;
      const minStart = addDays(lastDay, -399);
      const startDay = firstPossible < minStart ? minStart : firstPossible;
      for (let d = startDay; d <= lastDay; d = addDays(d, 1)) {
        register.push({ day: d, taken: byDay.has(d), marks: byDay.get(d) ?? {} });
      }
    }
    return { class: { _id: cls._id, name: cls.name, institutionId: cls.institutionId }, subject: activeSubject, attendanceBy, rules: scopedRules, manage, canEditMin, month: label, today, taken: sheets.length, students, register, sheets };
  },

  async file(classId: string, userId: string, month?: string, from?: string, to?: string, subjectId?: string) {
    const r = await this.report(classId, userId, month, from, to, subjectId);
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const YEAR_BG = ['FFE8F0FE', 'FFFEF3C7', 'FFE6F4EA', 'FFF3E8FF', 'FFFCE7F3', 'FFE0F2FE'];
    const formatDate = (iso: string) => {
      const [y, m, d] = iso.split('-');
      return `${Number(d)} ${MONTHS[Number(m) - 1]} '${y.slice(2)}`;
    };
    const yearFill = (iso: string): ExcelJS.Fill => ({
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: YEAR_BG[Number(iso.slice(0, 4)) % YEAR_BG.length] }
    });
    const thinBorder: Partial<ExcelJS.Borders> = {
      top: { style: 'thin', color: { argb: 'FFD6D3C9' } },
      left: { style: 'thin', color: { argb: 'FFD6D3C9' } },
      bottom: { style: 'thin', color: { argb: 'FFD6D3C9' } },
      right: { style: 'thin', color: { argb: 'FFD6D3C9' } }
    };
    const headerBorder: Partial<ExcelJS.Borders> = {
      top: { style: 'medium', color: { argb: 'FF1A1A1A' } },
      left: { style: 'thin', color: { argb: 'FFD6D3C9' } },
      bottom: { style: 'medium', color: { argb: 'FF1A1A1A' } },
      right: { style: 'thin', color: { argb: 'FFD6D3C9' } }
    };

    const dateCols = r.register.length
      ? r.register
      : from && to && from === to
        ? [{ day: from, taken: false, marks: {} as Record<string, Mark> }]
        : [];

    const wb = new ExcelJS.Workbook();
    const sheetTitle = (r.subject?.name || r.class.name || 'Attendance').replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Attendance';
    const ws = wb.addWorksheet(sheetTitle, {
      views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }]
    });

    ws.columns = [
      { header: 'Name', key: 'name', width: 24 },
      { header: 'Present', key: 'present', width: 9 },
      { header: 'Absent', key: 'absent', width: 9 },
      { header: 'Percent', key: 'percent', width: 10 },
      ...dateCols.map((col) => ({ header: formatDate(col.day), key: col.day, width: 12 }))
    ];

    // Style header row
    const headRow = ws.getRow(1);
    headRow.height = 24;
    headRow.eachCell((cell, colNumber) => {
      cell.font = { bold: true, size: 10, color: { argb: 'FF1A1A1A' } };
      cell.alignment = { vertical: 'middle', horizontal: colNumber === 1 ? 'left' : 'center' };
      cell.border = headerBorder;
      if (colNumber >= 5) {
        const col = dateCols[colNumber - 5];
        cell.fill = yearFill(col.day);
      } else {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F1E8' } };
      }
    });

    // Data rows
    r.students.forEach((st, idx) => {
      const rowValues = [
        st.displayName,
        st.P,
        st.A,
        st.percent === null ? '–' : `${st.percent}%`,
        ...dateCols.map((col) => col.marks[st._id] ?? '–')
      ];
      const row = ws.addRow(rowValues);
      row.height = 20;
      const isAlt = idx % 2 === 1;
      const baseFill: ExcelJS.Fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isAlt ? 'FFFAF9F6' : 'FFFFFFFF' }
      };

      row.eachCell((cell, colNumber) => {
        cell.border = thinBorder;
        cell.alignment = { vertical: 'middle', horizontal: colNumber === 1 ? 'left' : 'center' };
        if (colNumber === 1) {
          cell.font = { bold: true, size: 10, color: { argb: st.low ? 'FFB42318' : 'FF1A1A1A' } };
          cell.fill = st.low ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF1EE' } } : baseFill;
        } else if (colNumber === 4) {
          cell.font = { bold: true, size: 10, color: { argb: st.percent === null ? 'FF6B7280' : st.low ? 'FFB42318' : 'FF17693A' } };
          cell.fill = st.low ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF1EE' } } : baseFill;
        } else if (colNumber >= 5) {
          const val = String(cell.value ?? '–');
          if (val === 'P') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE3F6EA' } };
            cell.font = { bold: true, size: 10, color: { argb: 'FF17693A' } };
          } else if (val === 'A') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE1DC' } };
            cell.font = { bold: true, size: 10, color: { argb: 'FFB42318' } };
          } else {
            cell.fill = baseFill;
            cell.font = { bold: false, size: 10, color: { argb: 'FF9CA3AF' } };
          }
        } else {
          cell.font = { size: 10, color: { argb: 'FF1A1A1A' } };
          cell.fill = baseFill;
        }
      });
    });

    const raw = await wb.xlsx.writeBuffer();
    const body = Buffer.from(raw);
    return {
      name: `${r.class.name}${r.subject ? ` ${r.subject.name}` : ''} attendance ${r.month ?? 'all'}`.trim(),
      body,
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ext: 'xlsx'
    };
  },

  /** One student's own record in an institution: for the student, or for staff who may see it. */
  async record(institutionId: string, userId: string, studentId: string, month?: unknown) {
    const { institution, can, member } = await memberWith(institutionId, userId);
    const self = same(userId, studentId);
    if (!self && member.role === 'Student') throw new ApiError(403, 'Only staff see this');
    const target = mongoose.isValidObjectId(studentId) ? await InstitutionMember.findOne({ institutionId, userId: studentId, role: 'Student', status: 'Active' }).populate('userId', 'displayName') : null;
    if (!target) throw new ApiError(404, 'Student not found');
    const all = self || can('attendance.manage') || can('classes.all');
    const mine = all ? [] : await Class.find({ institutionId, teacherId: userId }).distinct('_id');
    const part = all ? [] : await Class.find({ institutionId, 'subjects.teacherId': userId }).select('subjects');
    const filter = all ? {} : { $or: [{ classId: { $in: mine } }, { subjectId: { $in: part.flatMap((k: any) => k.subjects.filter((s: any) => same(s.teacherId, userId)).map((s: any) => s._id)) } }] };
    const rules = rulesOf(institution);
    const today = dayOf();
    const span = monthOf(month) ?? monthOf(today.slice(0, 7))!;
    const sheets = await sheetsOf(institutionId, { 'marks.studentId': studentId, ...filter });
    const names: any[] = await Class.find({ _id: { $in: sheets.map((s) => s.classId) } }).select('name').lean();
    const rows = sheets.map((s) => ({ day: s.day as string, classId: String(s.classId), class: names.find((k) => same(k._id, s.classId))?.name ?? '', subject: s.subject as string, mark: s.marks.find((m: any) => same(m.studentId, studentId)).mark as Mark }));
    const total = none();
    const groups = new Map<string, { title: string; count: Count }>();
    for (const r of rows) {
      total[r.mark]++;
      const key = `${r.classId}/${r.subject}`;
      const g = groups.get(key) ?? { title: [r.class, r.subject].filter(Boolean).join(' · '), count: none() };
      g.count[r.mark]++;
      groups.set(key, g);
    }
    const percent = percentOf(total, rules);
    return {
      student: { _id: studentId, displayName: (target as any).userId?.displayName ?? '' }, rules, today, month: span.from.slice(0, 7), first: rows[0]?.day.slice(0, 7) ?? today.slice(0, 7),
      percent, low: percent !== null && percent < rules.low, count: total,
      groups: [...groups.values()].map((g) => ({ title: g.title, percent: percentOf(g.count, rules), ...g.count })),
      days: rows.filter((r) => r.day >= span.from && r.day <= span.to).map(({ day, class: cls, subject, mark }) => ({ day, class: cls, subject, mark })),
      holidays: [...(await holidays(institutionId, span.from, span.to))].map(([day, title]) => ({ day, title }))
    };
  },

  /** For the Attendance tile of an institution's front page. */
  async tile(institution: any, member: any, userId: string, permissions: string[]) {
    if (!member) return {};
    const rules = rulesOf(institution);
    if (member.role === 'Student') {
      const sheets = await sheetsOf(institution._id, { 'marks.studentId': userId });
      const n = none();
      for (const s of sheets) n[s.marks.find((m: any) => same(m.studentId, userId)).mark as Mark]++;
      const percent = percentOf(n, rules);
      return { attendance: { percent, low: percent !== null && percent < rules.low } };
    }
    const classes = await Class.find({ institutionId: institution._id, $or: [{ teacherId: userId }, { 'subjects.teacherId': userId }] });
    const mine = classes.flatMap((k: any) =>
      slotsOf(k, rules)
        .filter((s: any) => same(s.teacherId, userId) && enrolledIdsFor(k, s.subjectId).length > 0)
        .map((s: any) => `${k._id}/${s.subjectId}`)
    );
    const today = dayOf();
    const done = mine.length ? (await Attendance.find({ classId: { $in: classes.map((k: any) => k._id) }, day: today }).select('classId subjectId').lean()).map((s: any) => `${s.classId}/${s.subjectId ?? ''}`) : [];
    const off = mine.length > 0 && (await holidays(institution._id, today, today)).has(today);
    return { attendance: { see: mine.length > 0 || classes.length > 0 || permissions.includes('attendance.manage') || permissions.includes('classes.all'), toTake: off ? 0 : mine.filter((x) => !done.includes(x)).length } };
  },

  removeClass: (classId: unknown) => Attendance.deleteMany({ classId }),
  /** A person's account is erased: they are taken out of every sheet. */
  forget: (userId: unknown) => Attendance.updateMany({ 'marks.studentId': userId }, { $pull: { marks: { studentId: userId }, changes: { studentId: userId } } })
};
