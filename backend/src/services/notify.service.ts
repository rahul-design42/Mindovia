import mongoose from 'mongoose';
import Notification from '../models/Notification';
import Institution from '../models/Institution';
import InstitutionMember from '../models/InstitutionMember';
import { permissionsOf } from '../utils/membership';
import { emitTo } from '../socket';
import { PushService } from './push.service';

export type NotificationKind = 'request' | 'membership' | 'notice' | 'homework' | 'library' | 'exam' | 'class' | 'platform';
type What = { kind: NotificationKind; title: string; body?: string; screen?: string; params?: Record<string, string> };

const out = (n: any) => ({ _id: n._id, kind: n.kind, title: n.title, body: n.body, link: n.link, read: !!n.readAt, createdAt: n.createdAt });

export const NotifyService = {
  out,
  unread: (userId: unknown) => Notification.countDocuments({ userId, readAt: null }),

  /**
   * Tells people about something. Never fails the action that caused it: a problem here is only logged.
   * `except` leaves out the person who did the thing.
   */
  async send(userIds: unknown[], what: What, except?: unknown) {
    try {
      const ids = [...new Set(userIds.map(String))].filter((id) => id !== String(except ?? '') && mongoose.isValidObjectId(id));
      if (!ids.length) return;
      const made = await Notification.insertMany(
        ids.map((userId) => ({ userId, kind: what.kind, title: what.title.slice(0, 140), body: (what.body ?? '').slice(0, 300), link: { screen: what.screen ?? '', params: what.params ?? {} } }))
      );
      await Promise.all(made.map(async (n: any) => emitTo([n.userId], 'notification', { notification: out(n), unread: await this.unread(n.userId) })));
      PushService.send(ids, what);
    } catch (e) {
      console.error('Could not send a notification:', e);
    }
  },

  /**
   * The same thing to very many people at once (a platform announcement). Each device adds one to its own
   * count (`bump`) instead of the server counting for everybody. Answers how many people it went to.
   */
  async broadcast(userIds: unknown[], what: What) {
    const ids = [...new Set(userIds.map(String))];
    for (let i = 0; i < ids.length; i += 1000) {
      const part = ids.slice(i, i + 1000);
      const made = await Notification.insertMany(
        part.map((userId) => ({ userId, kind: what.kind, title: what.title.slice(0, 140), body: (what.body ?? '').slice(0, 300), link: { screen: what.screen ?? '', params: what.params ?? {} } }))
      );
      if (made[0]) emitTo(part, 'notification', { notification: { ...out(made[0]), _id: null }, bump: true });
      PushService.send(part, what);
    }
    return ids.length;
  },

  /** The active members of an institution: all, only students, or those whose role holds a permission. */
  async membersOf(institutionId: unknown, who: { permission?: string; role?: 'Student' } = {}) {
    const members = await InstitutionMember.find({ institutionId, status: 'Active', ...(who.role ? { role: who.role } : {}) });
    if (!who.permission) return members.map((m: any) => m.userId);
    const institution = await Institution.findById(institutionId);
    if (!institution) return [];
    return members.filter((m: any) => permissionsOf(institution, m).includes(who.permission!)).map((m: any) => m.userId);
  },

  async list(userId: string, before?: string) {
    const filter: any = { userId };
    if (before && !Number.isNaN(new Date(before).getTime())) filter.createdAt = { $lt: new Date(before) };
    const list = await Notification.find(filter).sort({ createdAt: -1 }).limit(40);
    return { items: list.map(out), unread: await this.unread(userId) };
  },

  /** Marks some, or all, as read. Answers how many are still unread. */
  async read(userId: string, ids?: unknown) {
    const filter: any = { userId, readAt: null };
    if (Array.isArray(ids)) filter._id = { $in: ids.filter((id) => mongoose.isValidObjectId(String(id))).slice(0, 200) };
    await Notification.updateMany(filter, { readAt: new Date() });
    const unread = await this.unread(userId);
    emitTo([userId], 'notification', { notification: null, unread });
    return { unread };
  }
};
