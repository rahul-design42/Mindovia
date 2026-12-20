import mongoose, { Schema, Document, Types } from 'mongoose';

/*
 * Fees of an institution. All amounts are whole paise, so nothing is ever rounded.
 * A plan is what a class pays, in one or more instalments. A due ties one student to one instalment and holds only what
 * is particular to them (a discount, or that they do not pay it). What a student still owes is always worked out from
 * the dues and the confirmed payments; it is not stored anywhere.
 */

export interface IFeeAccount extends Document {
  institutionId: Types.ObjectId;
  /** Where students pay: the institution's own UPI ID and the name their app will show. */
  upiId: string;
  payee: string;
  /** The last receipt number used, for each financial year ('2026-27'). */
  receipts: Map<string, number>;
}
const FeeAccountSchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, unique: true },
  upiId: { type: String, default: '' },
  payee: { type: String, default: '' },
  receipts: { type: Map, of: Number, default: {} }
}, { timestamps: true });

export interface IFeePlan extends Document {
  institutionId: Types.ObjectId;
  classId: Types.ObjectId;
  title: string;
  /** `dueOn`: 'YYYY-MM-DD', in India. */
  parts: Types.DocumentArray<{ _id: Types.ObjectId; title: string; amount: number; dueOn: string }>;
  createdBy: Types.ObjectId;
}
const FeePlanSchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true, index: true },
  classId: { type: Schema.Types.ObjectId, ref: 'Class', required: true, index: true },
  title: { type: String, required: true },
  parts: [{ title: { type: String, default: '' }, amount: { type: Number, required: true }, dueOn: { type: String, required: true } }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

export interface IFeeDue extends Document {
  institutionId: Types.ObjectId;
  planId: Types.ObjectId;
  partId: Types.ObjectId;
  studentId: Types.ObjectId;
  discount: number;
  /** Why there is a discount, or why they do not pay it. */
  reason: string;
  waived: boolean;
  /** Reminders already sent: 'soon', 'today', then the days it was late. */
  reminded: string[];
}
const FeeDueSchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  planId: { type: Schema.Types.ObjectId, ref: 'FeePlan', required: true, index: true },
  partId: { type: Schema.Types.ObjectId, required: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  discount: { type: Number, default: 0 },
  reason: { type: String, default: '' },
  waived: { type: Boolean, default: false },
  reminded: [{ type: String }]
}, { timestamps: true });
FeeDueSchema.index({ partId: 1, studentId: 1 }, { unique: true });
FeeDueSchema.index({ institutionId: 1, studentId: 1 });

/**
 * claimed: the student says they have paid. Staff look in the bank and make it confirmed (it then gets a receipt
 * number) or refused. cancelled: a receipt made by mistake; its number is never used again.
 */
export type PaymentState = 'claimed' | 'confirmed' | 'refused' | 'cancelled';
export interface IFeePayment extends Document {
  institutionId: Types.ObjectId;
  studentId: Types.ObjectId;
  amount: number;
  method: 'upi' | 'cash' | 'bank' | 'cheque';
  /** The UPI or bank reference, or the cheque number. */
  reference: string;
  /** The UPI reference again, as long as the payment stands. */
  refKey?: string;
  /** The day it was paid. */
  paidOn: string;
  note: string;
  state: PaymentState;
  receiptNo?: string;
  /** As they were when the receipt was made. */
  receipt?: { student: string; payer: string; institution: string; address: string; lines: { title: string; amount: number }[] };
  createdBy: Types.ObjectId;
  decidedBy?: Types.ObjectId;
  decidedAt?: Date;
  reason: string;
  createdAt: Date;
}
const FeePaymentSchema: Schema = new Schema({
  institutionId: { type: Schema.Types.ObjectId, ref: 'Institution', required: true },
  studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true },
  method: { type: String, enum: ['upi', 'cash', 'bank', 'cheque'], required: true },
  reference: { type: String, default: '' },
  refKey: { type: String },
  paidOn: { type: String, required: true },
  note: { type: String, default: '' },
  state: { type: String, enum: ['claimed', 'confirmed', 'refused', 'cancelled'], required: true },
  receiptNo: { type: String },
  receipt: {
    type: new Schema({
      student: String, payer: String, institution: String, address: String,
      lines: [new Schema({ title: String, amount: Number }, { _id: false })]
    }, { _id: false })
  },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  decidedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  decidedAt: { type: Date },
  reason: { type: String, default: '' }
}, { timestamps: true });
FeePaymentSchema.index({ institutionId: 1, state: 1, createdAt: -1 });
FeePaymentSchema.index({ institutionId: 1, studentId: 1 });
FeePaymentSchema.index({ institutionId: 1, receiptNo: 1 }, { unique: true, partialFilterExpression: { receiptNo: { $type: 'string' } } });
// One payment is not counted twice: a UPI reference belongs to one payment that stands.
FeePaymentSchema.index({ institutionId: 1, refKey: 1 }, { unique: true, partialFilterExpression: { refKey: { $type: 'string' } } });

export const FeeAccount = mongoose.models.FeeAccount || mongoose.model<IFeeAccount>('FeeAccount', FeeAccountSchema);
export const FeePlan = mongoose.models.FeePlan || mongoose.model<IFeePlan>('FeePlan', FeePlanSchema);
export const FeeDue = mongoose.models.FeeDue || mongoose.model<IFeeDue>('FeeDue', FeeDueSchema);
export const FeePayment = mongoose.models.FeePayment || mongoose.model<IFeePayment>('FeePayment', FeePaymentSchema);
