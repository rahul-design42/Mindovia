import { Request, Response } from 'express';
import Announcement from '../models/Announcement';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { getIO } from '../socket';

export const createAnnouncement = asyncHandler(async (req: Request, res: Response) => {
    const { title, message, institutionId } = req.body;
    
    const announcement = new Announcement({
        title,
        message,
        institutionId,
        authorId: req.user.id
    });

    await announcement.save();
    
    const populated = await announcement.populate('authorId', 'displayName avatar');

    // Emit socket event to the institution room
    try {
        const io = getIO();
        if (io) {
            io.to(`institution_${institutionId}`).emit('new_announcement', populated);
        }
    } catch (e) {
        console.error('Failed to emit socket event', e);
    }

    res.status(201).json(new ApiResponse(201, populated, 'Announcement created successfully'));
});

export const getAnnouncements = asyncHandler(async (req: Request, res: Response) => {
    const filter: any = {};
    if (req.query.institutionId) filter.institutionId = req.query.institutionId;

    const announcements = await Announcement.find(filter).populate('authorId', 'displayName avatar').sort({ createdAt: -1 });
    res.status(200).json(new ApiResponse(200, announcements, 'Announcements fetched'));
});
