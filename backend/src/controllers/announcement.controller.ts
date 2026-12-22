import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Announcement from '../models/Announcement';
import Class from '../models/Class';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { NotifyService } from '../services/notify.service';
import { memberWith } from '../utils/membership';

// Notices from an institution's staff — either to everyone or targeted to specific classes & subjects.

const view = (a: any, userId: string, admin: boolean, classNames: Map<string, string>) => ({
    _id: a._id, title: a.title, message: a.message, createdAt: a.createdAt,
    author: a.authorId ? { displayName: a.authorId.displayName, avatar: a.authorId.avatar } : null,
    targetClasses: (a.targetClasses ?? []).map((id: unknown) => ({ _id: String(id), name: classNames.get(String(id)) ?? '' })).filter((x: any) => x.name),
    targetSubjects: a.targetSubjects ?? [],
    mine: admin || String(a.authorId?._id) === userId
});

export const createAnnouncement = asyncHandler(async (req: Request, res: Response) => {
    const { institutionId } = req.body;
    const { member, institution } = await memberWith(institutionId, req.user.id, 'notices.post', true);
    const title = String(req.body.title ?? '').trim();
    const message = String(req.body.message ?? '').trim();
    if (!title || title.length > 120) throw new ApiError(400, 'Give the notice a title of up to 120 characters');
    if (!message || message.length > 2000) throw new ApiError(400, 'Write the notice, up to 2000 characters');

    const rawClasses = Array.isArray(req.body.targetClasses) ? [...new Set<string>(req.body.targetClasses.map(String).filter((id: string) => mongoose.isValidObjectId(id)))] : [];
    const targetSubjects = Array.isArray(req.body.targetSubjects)
        ? [...new Set<string>(req.body.targetSubjects.map((s: unknown) => String(s ?? '').trim()).filter(Boolean))].slice(0, 30)
        : [];

    const matchedClasses: any[] = rawClasses.length
        ? await Class.find({ _id: { $in: rawClasses }, institutionId: member.institutionId }).select('name students subjects')
        : [];
    const targetClasses = matchedClasses.map((c) => c._id);

    const announcement = await Announcement.create({
        title, message, institutionId: member.institutionId, authorId: req.user.id,
        targetClasses, targetSubjects
    });
    const populated = await announcement.populate('authorId', 'displayName avatar');

    let recipients: unknown[];
    if (matchedClasses.length) {
        const picked = new Set<string>();
        for (const cls of matchedClasses) {
            if (!targetSubjects.length) {
                for (const sid of cls.students) picked.add(String(sid));
            } else {
                const subs = cls.subjects.filter((s: any) => targetSubjects.some((t) => t.toLowerCase() === s.name.toLowerCase()));
                if (!subs.length) continue;
                for (const sub of subs) {
                    const list = sub.mode === 'elective' ? (sub.students ?? []) : cls.students;
                    for (const sid of list) picked.add(String(sid));
                }
            }
        }
        recipients = [...picked];
    } else {
        recipients = await NotifyService.membersOf(member.institutionId);
    }

    const label = matchedClasses.length
        ? [matchedClasses.map((c) => c.name).join(', '), targetSubjects.join(', ')].filter(Boolean).join(' · ')
        : institution.name;
    await NotifyService.send(recipients, {
        kind: 'notice', title: `${label}: ${announcement.title}`, body: announcement.message,
        screen: 'spaceSection', params: { id: String(member.institutionId), part: 'Notices' }
    }, req.user.id);

    const names = new Map<string, string>(matchedClasses.map((c) => [String(c._id), c.name]));
    res.status(201).json(new ApiResponse(201, view(populated, req.user.id, true, names), 'Notice posted'));
});

export const getAnnouncements = asyncHandler(async (req: Request, res: Response) => {
    const { member, can, viewer } = await memberWith(req.query.institutionId, req.user.id);
    const [list, classes] = await Promise.all([
        Announcement.find({ institutionId: member.institutionId }).populate('authorId', 'displayName avatar').sort({ createdAt: -1 }).limit(100),
        Class.find({ institutionId: member.institutionId }).select('name students subjects').lean<any[]>()
    ]);
    const names = new Map<string, string>(classes.map((c) => [String(c._id), c.name]));
    const isStudent = member.role === 'Student';
    const myClasses = new Set(isStudent ? classes.filter((c) => (c.students ?? []).some((s: unknown) => String(s) === req.user.id)).map((c) => String(c._id)) : []);

    const visible = isStudent
        ? list.filter((a: any) => {
            const targets: string[] = (a.targetClasses ?? []).map(String);
            if (!targets.length) return true;
            return targets.some((cid) => myClasses.has(cid));
        })
        : list;

    res.status(200).json(new ApiResponse(200, visible.map((a: any) => view(a, req.user.id, can('notices.manage') && !viewer, names)), 'Notices fetched'));
});

/** The person who posted a notice, or an admin, can take it down. */
export const deleteAnnouncement = asyncHandler(async (req: Request, res: Response) => {
    const found = mongoose.isValidObjectId(req.params.id) ? await Announcement.findById(req.params.id) : null;
    if (!found) throw new ApiError(404, 'Notice not found');
    const { can } = await memberWith(found.institutionId, req.user.id);
    if (!can('notices.manage') && String(found.authorId) !== req.user.id) throw new ApiError(403, 'Only the person who posted it or an admin can delete it');
    await found.deleteOne();
    res.status(200).json(new ApiResponse(200, null, 'Notice deleted'));
});
