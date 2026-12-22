import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog';
import Class from '../models/Class';
import { FeeAccount, FeeDue, FeePayment, FeePlan } from '../models/Fees';
import Institution from '../models/Institution';
import InstitutionMember from '../models/InstitutionMember';
import User from '../models/User';
import ApiError from '../utils/ApiError';
import { addDays, dayOf, dayText, readDay } from '../utils/day';
import { csv } from '../utils/download';
import { memberWith, SHUT } from '../utils/membership';
import { NotifyService } from './notify.service';

/*
 * Fees. No money passes through Mindoviaa: a student pays the institution's own UPI ID, or pays at the office, and
 * staff with the 'fees' permission confirm that the money arrived. Only that makes a receipt and lowers what is owed.
 * Confirmed payments settle the earliest instalments first.
 */

const same = (a: unknown, b: unknown) => String(a) === String(b);
const MOST = 100_000_000_00; // paise
const MOST_PARTS = 24;
const METHODS = ['upi', 'cash', 'bank', 'cheque'];
const METHOD: Record<string, string> = { upi: 'UPI', cash: 'Cash', bank: 'Bank transfer', cheque: 'Cheque' };
export const rupees = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

const readAmount = (v: unknown, what = 'an amount', zero = false) => {
  // Amounts travel as whole paise.
  const n = typeof v === 'number' ? v : NaN;
  if (!Number.isSafeInteger(n) || n < (zero ? 0 : 1) || n > MOST) throw new ApiError(400, `Give ${what}`);
  return n;
};
const text = (v: unknown, what: string, max: number, required = false) => {
  const t = String(v ?? '').trim();
  if (required && !t) throw new ApiError(400, `Give ${what}`);
  if (t.length > max) throw new ApiError(400, `${what[0]!.toUpperCase()}${what.slice(1)} is too long`);
  return t;
};
const asId = (v: unknown, message: string) => {
  if (typeof v !== 'string' || !mongoose.isValidObjectId(v)) throw new ApiError(404, message);
  return v;
};
/** Who is told when something happens with fees. */
const feePeople = (institutionId: unknown) => NotifyService.membersOf(institutionId, { permission: 'fees' });

const accountOf = async (institutionId: unknown) => {
  const a: any = await FeeAccount.findOne({ institutionId }).lean();
  return { upiId: a?.upiId ?? '', payee: a?.payee ?? '' };
};

/** Everybody in a class gets its instalments, also those who joined after the plan was made. Harmless to repeat. */
const enrol = async (plans: any[]) => {
  if (!plans.length) return;
  const classes: any[] = await Class.find({ _id: { $in: plans.map((p) => p.classId) } }).select('students').lean();
  const want = plans.flatMap((p) => (classes.find((k) => same(k._id, p.classId))?.students ?? []).flatMap((s: any) => p.parts.map((part: any) => ({ institutionId: p.institutionId, planId: p._id, partId: part._id, studentId: s }))));
  if (!want.length) return;
  const have = new Set((await FeeDue.find({ planId: { $in: plans.map((p) => p._id) } }).select('partId studentId').lean()).map((d: any) => `${d.partId}/${d.studentId}`));
  const missing = want.filter((w) => !have.has(`${w.partId}/${w.studentId}`));
  if (!missing.length) return;
  await FeeDue.insertMany(missing, { ordered: false }).catch((e: any) => {
    // Two people looked at the same moment: the other one made them.
    if (e?.code !== 11000) throw e;
  });
};

type Line = { _id: string; planId: string; classId: string; title: string; dueOn: string; amount: number; discount: number; reason: string; waived: boolean; net: number; paid: number; left: number; reminded: string[] };
type Ledger = { lines: Line[]; charged: number; paid: number; outstanding: number; overdue: number; credit: number };

type Part = { plan: any; part: any; name: string };
/** What each student owes. Confirmed payments settle the earliest instalments first; `credit` is what was paid beyond them. */
const ledgers = async (institutionId: unknown, filter: { studentIds?: string[]; classId?: string } = {}) => {
  const plans: any[] = await FeePlan.find({ institutionId }).lean();
  await enrol(plans);
  const of = filter.studentIds ? { studentId: { $in: filter.studentIds } } : {};
  const [dues, payments] = await Promise.all([
    FeeDue.find({ institutionId, ...of }).lean() as Promise<any[]>,
    FeePayment.find({ institutionId, state: 'confirmed', ...of }).select('studentId amount').lean() as Promise<any[]>
  ]);
  const today = dayOf();
  const out = new Map<string, Ledger>();
  const at = (id: string) => out.get(id) ?? out.set(id, { lines: [], charged: 0, paid: 0, outstanding: 0, overdue: 0, credit: 0 }).get(id)!;
  const parts = new Map<string, Part>(plans.flatMap((p) => p.parts.map((part: any, i: number) => [String(part._id), { plan: p, part, name: part.title || (p.parts.length > 1 ? `Instalment ${i + 1}` : '') }] as [string, Part])));
  for (const d of dues) {
    const found = parts.get(String(d.partId));
    if (!found) continue;
    const { plan, part, name } = found;
    const net = d.waived ? 0 : Math.max(0, part.amount - d.discount);
    at(String(d.studentId)).lines.push({
      _id: String(d._id), planId: String(plan._id), classId: String(plan.classId), title: [plan.title, name].filter(Boolean).join(' · '), dueOn: part.dueOn,
      amount: part.amount, discount: Math.min(d.discount, part.amount), reason: d.reason, waived: d.waived, net, paid: 0, left: net, reminded: d.reminded ?? []
    });
  }
  for (const p of payments) at(String(p.studentId)).paid += p.amount;
  for (const l of out.values()) {
    l.lines.sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a._id.localeCompare(b._id));
    let money = l.paid;
    for (const x of l.lines) {
      x.paid = Math.min(money, x.net);
      x.left = x.net - x.paid;
      money -= x.paid;
      l.charged += x.net;
      l.outstanding += x.left;
      if (x.dueOn < today) l.overdue += x.left;
    }
    l.credit = money;
  }
  return out;
};
const blank = (): Ledger => ({ lines: [], charged: 0, paid: 0, outstanding: 0, overdue: 0, credit: 0 });
const ledgerOf = async (institutionId: unknown, studentId: string) => (await ledgers(institutionId, { studentIds: [studentId] })).get(studentId) ?? blank();

const paymentOut = (p: any) => ({
  _id: p._id, amount: p.amount, method: p.method, methodName: METHOD[p.method], reference: p.reference, paidOn: p.paidOn, note: p.note, state: p.state,
  receiptNo: p.receiptNo ?? null, reason: p.reason, createdAt: p.createdAt, decidedAt: p.decidedAt ?? null
});
const lineOut = ({ reminded: _reminded, ...l }: Line, today: string) => ({ ...l, state: l.waived ? 'waived' : !l.left ? 'paid' : l.dueOn < today ? 'overdue' : 'due' });
const accountView = async (institutionId: unknown, studentId: string) => {
  const today = dayOf();
  const l = await ledgerOf(institutionId, studentId);
  const payments = await FeePayment.find({ institutionId, studentId }).sort({ createdAt: -1 }).limit(200).lean();
  return { today, charged: l.charged, paid: l.paid, outstanding: l.outstanding, overdue: l.overdue, credit: l.credit, lines: l.lines.map((x) => lineOut(x, today)), payments: payments.map(paymentOut) };
};

/** The financial year of a day, as it stands on receipts: '2026-27'. */
const yearOf = (day: string) => {
  const y = Number(day.slice(0, 4)) - (day.slice(5, 7) < '04' ? 1 : 0);
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
};

/**
 * Makes a payment count: gives it the next receipt number and writes down what it paid for. The number and the payment
 * are saved together or not at all, so no number is lost or given twice. `make` is a new payment, `id` one that waits.
 */
const confirm = async (institutionId: unknown, userId: string, what: { id?: string; make?: any }) => {
  const asked: any = what.make ?? (await FeePayment.findOne({ _id: what.id, institutionId, state: 'claimed' }).lean());
  const late = new ApiError(409, 'Somebody else has already answered this payment');
  if (!asked) throw late;
  const studentId = String(asked.studentId);
  const [l, student, place]: [Ledger, any, any] = await Promise.all([
    ledgerOf(institutionId, studentId), User.findById(studentId).select('displayName username'), Institution.findById(institutionId).select('name address city')
  ]);
  let money: number = asked.amount;
  const lines: { title: string; amount: number }[] = [];
  for (const x of l.lines) {
    const part = Math.min(money, x.left);
    money -= part;
    if (part) lines.push({ title: x.title, amount: part });
  }
  if (money > 0) lines.push({ title: 'Paid ahead', amount: money });
  const receipt = { student: student?.displayName ?? '', payer: student?.username ?? '', institution: place?.name ?? '', address: [place?.address, place?.city].filter(Boolean).join(', '), lines };
  let done: any = null;
  await mongoose.connection.transaction(async (session) => {
    const year = yearOf(dayOf());
    const account: any = await FeeAccount.findOneAndUpdate({ institutionId }, { $inc: { [`receipts.${year}`]: 1 } }, { upsert: true, new: true, session });
    const set = { state: 'confirmed', receiptNo: `${year}/${String(account.receipts.get(year)).padStart(4, '0')}`, receipt, decidedBy: userId, decidedAt: new Date() };
    if (what.id) {
      done = await FeePayment.findOneAndUpdate({ _id: what.id, institutionId, state: 'claimed' }, { $set: set }, { new: true, session });
      if (!done) throw late;
    } else [done] = await FeePayment.create([{ ...asked, institutionId, ...set }], { session });
  });
  await NotifyService.send([studentId], { kind: 'class', title: `Payment received: ${rupees(done.amount)}`, body: `Receipt ${done.receiptNo}`, screen: 'feeReceipt', params: { id: String(done._id) } }, userId);
  return done;
};
const onlyOnce = (e: any) => {
  if (e?.code === 11000 && /refKey/.test(String(e?.message))) throw new ApiError(400, 'That UPI reference has been given already');
  throw e;
};

const planFor = async (id: string, userId: string) => {
  const plan: any = await FeePlan.findById(asId(id, 'Fee not found'));
  if (!plan) throw new ApiError(404, 'Fee not found');
  await memberWith(plan.institutionId, userId, 'fees', true);
  return plan;
};
const classFor = async (id: string, userId: string, open = false) => {
  const cls: any = await Class.findById(asId(id, 'Class not found'));
  if (!cls) throw new ApiError(404, 'Class not found');
  return { cls, ...(await memberWith(cls.institutionId, userId, 'fees', open)) };
};
const readParts = (value: unknown, before: any[] = []) => {
  if (!Array.isArray(value) || !value.length || value.length > MOST_PARTS) throw new ApiError(400, `Give 1 to ${MOST_PARTS} instalments`);
  const parts = value.map((p: any) => {
    const old = p?._id ? before.find((x) => same(x._id, p._id)) : null;
    if (p?._id && !old) throw new ApiError(409, 'This fee has changed. Open it again.');
    return { _id: old?._id ?? new mongoose.Types.ObjectId(), title: text(p?.title, 'the name of the instalment', 60), amount: readAmount(p?.amount, 'the amount of every instalment'), dueOn: readDay(p?.dueOn, 'Choose the day every instalment is due') };
  });
  if (new Set(parts.map((p) => String(p._id))).size !== parts.length) throw new ApiError(400, 'An instalment is there twice');
  return parts;
};
const people = async (ids: unknown[]) => {
  const found: any[] = await User.find({ _id: { $in: ids } }).select('displayName username avatar').lean();
  return new Map(found.map((p) => [String(p._id), p]));
};

/** Days late on which a reminder goes out by itself. */
const LATE = [1, 7, 15, 30];

export const FeesService = {
  rupees,

  /* ---------- for staff ---------- */

  async overview(institutionId: string, userId: string) {
    const { institution, can, viewer } = await memberWith(institutionId, userId, 'fees');
    const [classes, plans, all, claims] = await Promise.all([
      Class.find({ institutionId }).sort({ name: 1 }).select('name students').lean() as Promise<any[]>,
      FeePlan.find({ institutionId }).select('classId').lean() as Promise<any[]>,
      ledgers(institutionId),
      FeePayment.find({ institutionId, state: 'claimed' }).sort({ createdAt: 1 }).limit(200).lean() as Promise<any[]>
    ]);
    const who = await people(claims.map((p) => p.studentId));
    const month = dayOf().slice(0, 7);
    const got: any[] = await FeePayment.aggregate([{ $match: { institutionId: institution._id, state: 'confirmed', paidOn: { $gte: `${month}-01`, $lte: `${month}-31` } } }, { $group: { _id: null, sum: { $sum: '$amount' } } }]);
    const sum = (k: any, what: 'left' | 'overdue') => {
      const today = dayOf();
      let n = 0;
      for (const l of all.values()) for (const x of l.lines) if (x.classId === String(k._id) && (what === 'left' || x.dueOn < today)) n += x.left;
      return n;
    };
    return {
      account: await accountOf(institutionId), canChangeAccount: can('fees.account') && !viewer,
      outstanding: [...all.values()].reduce((n, l) => n + l.outstanding, 0), overdue: [...all.values()].reduce((n, l) => n + l.overdue, 0), thisMonth: got[0]?.sum ?? 0,
      claims: claims.map((p) => ({ ...paymentOut(p), student: { _id: p.studentId, displayName: who.get(String(p.studentId))?.displayName ?? '', avatar: who.get(String(p.studentId))?.avatar } })),
      classes: classes.map((k) => ({ _id: k._id, name: k.name, students: k.students.length, plans: plans.filter((p) => same(p.classId, k._id)).length, outstanding: sum(k, 'left'), overdue: sum(k, 'overdue') }))
    };
  },

  async saveAccount(institutionId: string, userId: string, body: any) {
    const { institution } = await memberWith(institutionId, userId, 'fees.account');
    const upiId = text(body.upiId, 'the UPI ID', 100).toLowerCase();
    const payee = text(body.payee, 'the name on the account', 60);
    if (upiId && !/^[a-z0-9][a-z0-9._-]{1,79}@[a-z][a-z0-9]{1,19}$/.test(upiId)) throw new ApiError(400, 'That UPI ID does not look right. It looks like name@bank');
    if (upiId && !payee) throw new ApiError(400, 'Give the name on the account');
    const before = await accountOf(institutionId);
    await FeeAccount.updateOne({ institutionId }, { $set: { upiId, payee } }, { upsert: true });
    if (before.upiId !== upiId) {
      // Money goes there, so a change is written down and everyone who looks after fees hears of it.
      await AuditLog.create({ institutionId, userId, action: 'CHANGE_FEE_ACCOUNT', details: { from: before.upiId, to: upiId } });
      await NotifyService.send(await feePeople(institutionId), { kind: 'class', title: upiId ? 'The UPI ID for fees was changed' : 'The UPI ID for fees was removed', body: [institution.name, upiId].filter(Boolean).join(' · '), screen: 'spaceSection', params: { id: String(institutionId), part: 'Fees' } }, userId);
    }
    return { upiId, payee };
  },

  async classFees(classId: string, userId: string) {
    const { cls } = await classFor(classId, userId);
    const [plans, all] = await Promise.all([FeePlan.find({ classId }).sort({ createdAt: 1 }).lean() as Promise<any[]>, ledgers(cls.institutionId)]);
    const today = dayOf();
    const rows = [...all].map(([id, l]) => ({ id, lines: l.lines.filter((x) => x.classId === String(classId)) })).filter((r) => r.lines.length || cls.students.some((s: unknown) => same(s, r.id)));
    const who = await people([...rows.map((r) => r.id), ...cls.students]);
    return {
      class: { _id: cls._id, name: cls.name, institutionId: cls.institutionId }, today,
      plans: plans.map((p) => ({ _id: p._id, title: p.title, parts: p.parts.map((x: any) => ({ _id: x._id, title: x.title, amount: x.amount, dueOn: x.dueOn })) })),
      students: rows.filter((r) => who.has(r.id)).map((r) => {
        const p: any = who.get(r.id);
        const sum = (f: (x: Line) => number) => r.lines.reduce((n, x) => n + f(x), 0);
        return { _id: r.id, displayName: p.displayName, username: p.username, avatar: p.avatar, charged: sum((x) => x.net), paid: sum((x) => x.paid), outstanding: sum((x) => x.left), overdue: sum((x) => (x.dueOn < today ? x.left : 0)), left: !cls.students.some((s: unknown) => same(s, r.id)) };
      }).sort((a, b) => b.overdue - a.overdue || a.displayName.localeCompare(b.displayName))
    };
  },

  async savePlan(classId: string, planId: string | null, userId: string, body: any) {
    const before = planId ? await planFor(planId, userId) : null;
    const { cls } = await classFor(before ? String(before.classId) : classId, userId, true);
    const title = text(body.title, 'the fee a name', 80, true);
    const parts = readParts(body.parts, before?.parts);
    const plan = before ?? new FeePlan({ institutionId: cls.institutionId, classId: cls._id, createdBy: userId });
    const old = before ? { title: before.title, parts: before.parts.map((p: any) => ({ amount: p.amount, dueOn: p.dueOn })) } : null;
    // An instalment that now falls due later is reminded of again.
    const moved = before ? before.parts.filter((p: any) => parts.some((x) => same(x._id, p._id) && x.dueOn !== p.dueOn)).map((p: any) => p._id) : [];
    plan.title = title;
    plan.parts = parts as any;
    await plan.save();
    if (before) await FeeDue.deleteMany({ planId: plan._id, partId: { $nin: parts.map((p) => p._id) } });
    if (moved.length) await FeeDue.updateMany({ partId: { $in: moved } }, { $set: { reminded: [] } });
    await enrol([plan.toObject()]);
    await AuditLog.create({ institutionId: cls.institutionId, userId, action: before ? 'CHANGE_FEE' : 'CREATE_FEE', targetId: plan._id, targetType: 'FeePlan', details: { title, from: old, to: parts.map((p) => ({ amount: p.amount, dueOn: p.dueOn })) } });
    if (!before) await NotifyService.send(cls.students, { kind: 'class', title: `New fee: ${title}`, body: `${cls.name} · ${rupees(parts.reduce((n, p) => n + p.amount, 0))}`, screen: 'spaceSection', params: { id: String(cls.institutionId), part: 'Fees' } }, userId);
    return { _id: plan._id };
  },

  async removePlan(planId: string, userId: string) {
    const plan = await planFor(planId, userId);
    await plan.deleteOne();
    await FeeDue.deleteMany({ planId: plan._id });
    await AuditLog.create({ institutionId: plan.institutionId, userId, action: 'DELETE_FEE', targetId: plan._id, targetType: 'FeePlan', details: { title: plan.title, parts: plan.parts.map((p: any) => ({ amount: p.amount, dueOn: p.dueOn })) } });
    return null;
  },

  /** A discount for one student, or that they do not pay an instalment. `rest` does the same for the later instalments of that fee. */
  async adjust(dueId: string, userId: string, body: any) {
    const due: any = await FeeDue.findById(asId(dueId, 'Not found'));
    if (!due) throw new ApiError(404, 'Not found');
    await memberWith(due.institutionId, userId, 'fees', true);
    const plan: any = await FeePlan.findById(due.planId);
    const part = plan?.parts.find((p: any) => same(p._id, due.partId));
    if (!part) throw new ApiError(404, 'Not found');
    const waived = body.waived === true;
    const discount = waived ? 0 : readAmount(body.discount ?? 0, 'the discount', true);
    if (discount > part.amount) throw new ApiError(400, 'The discount is more than the fee');
    const reason = text(body.reason, 'the reason', 300, waived || discount > 0);
    const parts = body.rest === true ? plan.parts.filter((p: any) => p.dueOn >= part.dueOn) : [part];
    for (const p of parts) await FeeDue.updateOne({ partId: p._id, studentId: due.studentId }, { $set: { waived, discount: Math.min(discount, p.amount), reason } });
    await AuditLog.create({ institutionId: due.institutionId, userId, action: 'ADJUST_FEE', targetId: due.studentId, targetType: 'User', details: { fee: plan.title, instalments: parts.length, waived, discount, reason, before: { waived: due.waived, discount: due.discount } } });
    return null;
  },

  /** One student's fees, for staff. */
  async student(institutionId: string, studentId: string, userId: string) {
    await memberWith(institutionId, userId, 'fees');
    const sid = asId(studentId, 'Student not found');
    const [member, hasPaid, hasDue] = await Promise.all([InstitutionMember.findOne({ institutionId, userId: sid, role: 'Student' }), FeePayment.exists({ institutionId, studentId: sid }), FeeDue.exists({ institutionId, studentId: sid })]);
    const person: any = member || hasPaid || hasDue ? await User.findById(sid).select('displayName username avatar') : null;
    if (!person) throw new ApiError(404, 'Student not found');
    return { student: { _id: person._id, displayName: person.displayName, username: person.username, avatar: person.avatar }, here: member?.status === 'Active', ...(await accountView(institutionId, sid)) };
  },

  /** Staff write down money they have received. */
  async record(institutionId: string, userId: string, body: any) {
    await memberWith(institutionId, userId, 'fees', true);
    const studentId = asId(body.studentId, 'Student not found');
    if (!(await InstitutionMember.exists({ institutionId, userId: studentId, role: 'Student' })) && !(await FeeDue.exists({ institutionId, studentId }))) throw new ApiError(404, 'Student not found');
    if (!METHODS.includes(body.method)) throw new ApiError(400, 'Choose how it was paid');
    const paidOn = readDay(body.paidOn ?? dayOf(), 'Choose the day it was paid');
    if (paidOn > dayOf()) throw new ApiError(400, 'That day has not come yet');
    const make = { studentId, amount: readAmount(body.amount), method: body.method, reference: text(body.reference, 'the reference', 60).toUpperCase(), paidOn, note: text(body.note, 'the note', 200), createdBy: userId };
    const p = await confirm(institutionId, userId, { make: { ...make, ...(make.method === 'upi' && make.reference ? { refKey: make.reference } : {}) } }).catch(onlyOnce);
    return paymentOut(p);
  },

  /** Staff answer a payment a student told them about, or take back a receipt made by mistake. */
  async decide(paymentId: string, userId: string, body: any) {
    const p: any = await FeePayment.findById(asId(paymentId, 'Payment not found'));
    if (!p) throw new ApiError(404, 'Payment not found');
    await memberWith(p.institutionId, userId, 'fees', true);
    if (body.action === 'confirm') return paymentOut(await confirm(p.institutionId, userId, { id: String(p._id) }));
    const reason = text(body.reason, 'the reason', 300, true);
    const [from, to] = body.action === 'refuse' ? ['claimed', 'refused'] : body.action === 'cancel' ? ['confirmed', 'cancelled'] : ['', ''];
    if (!from) throw new ApiError(400, 'Nothing to do');
    const done = await FeePayment.findOneAndUpdate({ _id: p._id, state: from }, { $set: { state: to, reason, decidedBy: userId, decidedAt: new Date() }, $unset: { refKey: 1 } }, { new: true });
    if (!done) throw new ApiError(409, 'Somebody else has already answered this payment');
    await AuditLog.create({ institutionId: p.institutionId, userId, action: to === 'refused' ? 'REFUSE_PAYMENT' : 'CANCEL_RECEIPT', targetId: p._id, targetType: 'FeePayment', details: { amount: p.amount, receiptNo: p.receiptNo, reason } });
    await NotifyService.send([p.studentId], { kind: 'class', title: to === 'refused' ? `Payment not found: ${rupees(p.amount)}` : `Receipt ${p.receiptNo} was cancelled`, body: reason, screen: 'spaceSection', params: { id: String(p.institutionId), part: 'Fees' } }, userId);
    return paymentOut(done);
  },

  /** Tells everyone in a class who is late. Once a day at most. */
  async remind(classId: string, userId: string) {
    const { cls } = await classFor(classId, userId, true);
    const late = (await this.classFees(classId, userId)).students.filter((s) => s.overdue > 0 && !s.left);
    if (!late.length) throw new ApiError(400, 'Nobody here is late');
    if (await AuditLog.exists({ institutionId: cls.institutionId, action: 'REMIND_FEES', targetId: cls._id, timestamp: { $gt: new Date(Date.now() - 20 * 3600_000) } })) throw new ApiError(400, 'They were reminded today already');
    await AuditLog.create({ institutionId: cls.institutionId, userId, action: 'REMIND_FEES', targetId: cls._id, targetType: 'Class', details: { students: late.length } });
    for (const s of late) await NotifyService.send([s._id], { kind: 'class', title: `Fees overdue: ${rupees(s.overdue)}`, body: cls.name, screen: 'spaceSection', params: { id: String(cls.institutionId), part: 'Fees' } });
    return { reminded: late.length };
  },

  /** Every payment and what is owed in a class, as a file. */
  async file(classId: string, userId: string) {
    const r = await this.classFees(classId, userId);
    const money = (p: number) => p / 100;
    const payments: any[] = await FeePayment.find({ institutionId: r.class.institutionId, studentId: { $in: r.students.map((s) => s._id) }, state: { $in: ['confirmed', 'cancelled'] } }).sort({ decidedAt: 1 }).lean();
    const nameOf = (id: unknown) => r.students.find((s) => same(s._id, id))?.displayName ?? '';
    return {
      name: `${r.class.name} fees ${r.today}`,
      body: csv([
        ['Name', 'Username', 'To pay', 'Paid', 'Left', 'Overdue'],
        ...r.students.map((s) => [s.displayName, s.username, money(s.charged), money(s.paid), money(s.outstanding), money(s.overdue)]),
        [], ['Receipt', 'Name', 'Paid on', 'Amount', 'How', 'Reference', 'State'],
        ...payments.map((p) => [p.receiptNo, nameOf(p.studentId), p.paidOn, money(p.amount), METHOD[p.method], p.reference, p.state])
      ])
    };
  },

  /* ---------- for the student ---------- */

  async mine(institutionId: string, userId: string) {
    const { member, institution } = await memberWith(institutionId, userId);
    if (member.role !== 'Student') throw new ApiError(403, 'Only students have fees');
    return { ...(await accountView(institutionId, userId)), account: await accountOf(institutionId), open: institution.status === 'Active' };
  },

  /** A student tells that they have paid by UPI. Nothing changes until staff have found the money. */
  async claim(institutionId: string, userId: string, body: any) {
    const { member, institution } = await memberWith(institutionId, userId, undefined, true);
    if (member.role !== 'Student') throw new ApiError(403, 'Only students pay fees');
    if (!(await accountOf(institutionId)).upiId) throw new ApiError(400, 'This institution does not take UPI here');
    const amount = readAmount(body.amount);
    // The number every UPI app shows for a payment has 12 digits.
    const reference = String(body.reference ?? '').replace(/\s/g, '').toUpperCase();
    if (!/^\d{12}$/.test(reference)) throw new ApiError(400, 'The UPI reference has 12 digits. Your UPI app shows it with the payment.');
    if ((await FeePayment.countDocuments({ institutionId, studentId: userId, state: 'claimed' })) >= 5) throw new ApiError(400, 'Wait until your earlier payments are confirmed');
    const p: any = await FeePayment.create({ institutionId, studentId: userId, amount, method: 'upi', reference, refKey: reference, paidOn: dayOf(), state: 'claimed', createdBy: userId }).catch(onlyOnce);
    const me: any = await User.findById(userId).select('displayName');
    await NotifyService.send(await feePeople(institutionId), { kind: 'class', title: `${me?.displayName ?? 'A student'} paid ${rupees(amount)}`, body: `To confirm · ${institution.name}`, screen: 'spaceSection', params: { id: String(institutionId), part: 'Fees' } });
    return paymentOut(p);
  },

  /** A student takes back what they said, while nobody has answered it. */
  async withdraw(paymentId: string, userId: string) {
    const done = await FeePayment.findOneAndDelete({ _id: asId(paymentId, 'Payment not found'), studentId: userId, createdBy: userId, state: 'claimed' });
    if (!done) throw new ApiError(409, 'This payment has been answered already');
    return null;
  },

  /** A receipt, for its student and for those who look after fees. */
  async receipt(paymentId: string, userId: string) {
    const p: any = await FeePayment.findById(asId(paymentId, 'Receipt not found'));
    if (!p || !p.receiptNo) throw new ApiError(404, 'Receipt not found');
    // The student keeps their receipts, also after leaving.
    const staff = same(p.studentId, userId) ? false : !(await memberWith(p.institutionId, userId, 'fees')).viewer;
    return { ...paymentOut(p), ...(p.receipt?.toObject?.() ?? p.receipt), staff, institutionId: p.institutionId, studentId: p.studentId, words: inWords(p.amount) };
  },

  /** The receipt as a page to print or keep. */
  async page(paymentId: string, userId: string) {
    const r: any = await this.receipt(paymentId, userId);
    const e = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (x) => `&#${x.charCodeAt(0)};`);
    const row = (a: string, b: string) => `<tr><th>${e(a)}</th><td>${e(b)}</td></tr>`;
    return {
      name: `Receipt ${r.receiptNo}`, type: 'text/html',
      body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Receipt ${e(r.receiptNo)}</title><style>
body{font:16px/1.5 system-ui,sans-serif;color:#1a1a1a;margin:0;padding:24px}main{max-width:620px;margin:0 auto;border:2px solid #1a1a1a;border-radius:12px;padding:24px}
h1{font-size:24px;margin:0}p{margin:2px 0}table{width:100%;border-collapse:collapse;margin:18px 0}th{text-align:left;font-weight:600}td{text-align:right}th,td{padding:7px 0;border-bottom:1px solid #ccc}
.sum th,.sum td{font-size:20px;font-weight:700;border:0}.void{color:#b3261e;font-weight:700;font-size:20px}small{color:#555}@media print{body{padding:0}main{border:0}}</style></head><body><main>
<h1>${e(r.institution)}</h1><p>${e(r.address)}</p>${r.state === 'cancelled' ? `<p class="void">Cancelled: ${e(r.reason)}</p>` : ''}
<table>${row('Receipt', r.receiptNo)}${row('Date', dayText(dayOf(r.decidedAt ?? r.createdAt)))}${row('Student', `${r.student} (${r.payer})`)}${row('Paid on', dayText(r.paidOn))}${row('Paid by', [r.methodName, r.reference].filter(Boolean).join(' · '))}</table>
<table>${r.lines.map((l: any) => row(l.title, rupees(l.amount))).join('')}<tr class="sum"><th>Total</th><td>${e(rupees(r.amount))}</td></tr></table>
<p>${e(r.words)}</p>${r.note ? `<p>${e(r.note)}</p>` : ''}<p><small>Made with Mindoviaa for ${e(r.institution)}. The payment was made to the institution itself.</small></p></main></body></html>`
    };
  },

  /* ---------- by itself ---------- */

  /** For the Fees tile of an institution's front page. */
  async tile(institutionId: unknown, member: any, userId: string, permissions: string[]) {
    if (!member) return {};
    if (member.role === 'Student') {
      if (!(await FeePlan.exists({ institutionId })) && !(await FeePayment.exists({ institutionId, studentId: userId }))) return {};
      const l = await ledgerOf(institutionId, userId);
      return l.lines.length || l.paid ? { fees: { outstanding: l.outstanding, overdue: l.overdue } } : {};
    }
    return permissions.includes('fees') ? { fees: { toConfirm: await FeePayment.countDocuments({ institutionId, state: 'claimed' }) } } : {};
  },

  /** Reminds of what is due in three days, today, and then late. Each reminder goes once; after a pause only the latest. */
  async remindAll(now = Date.now()) {
    const today = dayOf(now);
    // Nobody wants to hear about money at night.
    const hour = new Date(now + 5.5 * 3600_000).getUTCHours();
    if (hour < 9 || hour >= 20) return 0;
    let sent = 0;
    for (const institutionId of await FeePlan.distinct('institutionId')) {
      const place: any = await Institution.findById(institutionId).select('name status');
      if (!place || SHUT.includes(place.status) || place.status !== 'Active') continue;
      const here = new Set((await InstitutionMember.find({ institutionId, role: 'Student', status: 'Active' }).distinct('userId')).map(String));
      for (const [studentId, l] of await ledgers(institutionId)) {
        if (!here.has(studentId)) continue;
        const due: { line: Line; key: string }[] = [];
        for (const line of l.lines) {
          if (!line.left) continue;
          const days = Math.round((Date.parse(today) - Date.parse(line.dueOn)) / 86400_000);
          const key = days === 0 ? 'today' : days < 0 && days >= -3 ? 'soon' : days > 0 && days <= 40 ? `late${[...LATE].reverse().find((n) => days >= n)}` : '';
          if (key && !line.reminded.includes(key)) due.push({ line, key });
        }
        if (!due.length) continue;
        for (const { line, key } of due) {
          // Marked first: two servers at work at once send it once.
          const mine = await FeeDue.updateOne({ _id: line._id, reminded: { $ne: key } }, { $addToSet: { reminded: key } });
          if (!mine.modifiedCount) continue;
          sent++;
          const when = key === 'today' ? 'is due today' : key === 'soon' ? `is due on ${dayText(line.dueOn)}` : `was due on ${dayText(line.dueOn)}`;
          await NotifyService.send([studentId], { kind: 'class', title: `${rupees(line.left)} ${when}`, body: `${line.title} · ${place.name}`, screen: 'spaceSection', params: { id: String(institutionId), part: 'Fees' } });
        }
      }
    }
    return sent;
  },

  /** A class is deleted: its fees are no longer asked for. What was paid, and the receipts, stay with the institution. */
  async removeClass(classId: unknown) {
    const plans = await FeePlan.find({ classId }).distinct('_id');
    await FeeDue.deleteMany({ planId: { $in: plans } });
    await FeePlan.deleteMany({ _id: { $in: plans } });
  },
  /** An account is erased. The institution has to keep its accounts, so payments stay, without a name. */
  async forget(userId: unknown) {
    await FeeDue.deleteMany({ studentId: userId });
    await FeePayment.deleteMany({ studentId: userId, state: { $in: ['claimed', 'refused'] } });
    await FeePayment.updateMany({ studentId: userId }, { $set: { 'receipt.student': 'Deleted User', 'receipt.payer': '', reference: '', note: '' }, $unset: { refKey: 1 } });
  }
};

const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const words = (n: number): string => {
  if (n < 20) return ONES[n]!;
  if (n < 100) return [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join(' ');
  for (const [size, name] of [[1e7, 'crore'], [1e5, 'lakh'], [1000, 'thousand'], [100, 'hundred']] as [number, string][]) {
    if (n >= size) return [words(Math.floor(n / size)), name, words(n % size)].filter(Boolean).join(' ');
  }
  return '';
};
/** "Rupees one lakh two thousand and fifty paise only" */
export const inWords = (paise: number) => {
  const r = Math.floor(paise / 100);
  const p = paise % 100;
  return `${[r ? `Rupees ${words(r)}` : '', p ? `${words(p)} paise` : ''].filter(Boolean).join(' and ')} only`;
};
