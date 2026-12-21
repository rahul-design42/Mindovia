import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Announcement from '../models/Announcement';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { NotifyService } from '../services/notify.service';
import { memberWith } from '../utils/membership';

// Notices from an institution's staff to everyone in it.

const view = (a: any, userId: string, admin: boolean) => ({
    _id: a._id, title: a.title, message: a.message, createdAt: a.createdAt,
    author: a.authorId ? { displayName: a.authorId.displayName, avatar: a.authorId.avatar } : null,
    mine: admin || String(a.authorId?._id) === userId
});

export const createAnnouncement = asyncHandler(async (req: Request, res: Response) => {
    const { institutionId } = req.body;
    const { member, institution } = await memberWith(institutionId, req.user.id, 'notices.post', true);
    const title = String(req.body.title ?? '').trim();
    const message = String(req.body.message ?? '').trim();
    if (!title || title.length > 120) throw new ApiError(400, 'Give the notice a title of up to 120 characters');
    if (!message || message.length > 2000) throw new ApiError(400, 'Write the notice, up to 2000 characters');

    const announcement = await Announcement.create({ title, message, institutionId: member.institutionId, authorId: req.user.id });
    const populated = await announcement.populate('authorId', 'displayName avatar');
    await NotifyService.send(await NotifyService.membersOf(member.institutionId), {
        kind: 'notice', title: `${institution.name}: ${announcement.title}`, body: announcement.message,
        screen: 'spaceSection', params: { id: String(member.institutionId), part: 'Notices' }
    }, req.user.id);
    res.status(201).json(new ApiResponse(201, view(populated, req.user.id, true), 'Notice posted'));
});

export const getAnnouncements = asyncHandler(async (req: Request, res: Response) => {
    const { member, can, viewer } = await memberWith(req.query.institutionId, req.user.id);
    const list = await Announcement.find({ institutionId: member.institutionId }).populate('authorId', 'displayName avatar').sort({ createdAt: -1 }).limit(100);
    res.status(200).json(new ApiResponse(200, list.map((a: any) => view(a, req.user.id, can('notices.manage') && !viewer)), 'Notices fetched'));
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
