import { Request, Response } from 'express';
import Group from '../models/Group';
import GroupMessage from '../models/GroupMessage';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import mongoose from 'mongoose';
import crypto from 'crypto';
import { getIO } from '../socket';

export const getGroups = asyncHandler(async (req: Request, res: Response) => {
    const isArchived = req.query.archived === 'true';
    const isMuted = req.query.muted === 'true';
    
    // Build query
    const query: any = { members: req.user.id };
    
    if (isArchived) {
        query.archivedBy = req.user.id;
    } else {
        query.archivedBy = { $ne: req.user.id };
    }

    if (isMuted) {
        query['mutedBy.userId'] = req.user.id;
    }

    const groups = await Group.find(query).sort({ updatedAt: -1 });

    const formattedGroups = await Promise.all(groups.map(async (g) => {
        const lastMsg = await GroupMessage.findOne({ groupId: g._id, deletedForMe: { $ne: new mongoose.Types.ObjectId(req.user.id) } }).sort({ timestamp: -1 });
        
        let unreadCount = 0;
        if (lastMsg) {
            unreadCount = await GroupMessage.countDocuments({ groupId: g._id, seenBy: { $ne: req.user.id } });
        }

        let lastMessageText = 'No messages yet';
        if (lastMsg) {
            if (lastMsg.deleted) lastMessageText = 'This message was deleted';
            else if (lastMsg.isSystemMessage) lastMessageText = lastMsg.text;
            else if (lastMsg.attachments && lastMsg.attachments.length > 0) lastMessageText = `📸 ${lastMsg.attachments[0].messageType}`;
            else lastMessageText = lastMsg.text;
        }

        return {
            id: g._id,
            name: g.name,
            description: g.description,
            membersCount: g.members.length,
            avatar: g.avatar,
            lastMessage: lastMessageText,
            time: lastMsg ? new Date(lastMsg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
            unreadCount
        };
    }));

    res.status(200).json(new ApiResponse(200, formattedGroups, 'Groups fetched'));
});

export const getInstitutionGroups = asyncHandler(async (req: Request, res: Response) => {
    const institutionId = req.query.institutionId as string;
    if (!institutionId) throw new ApiError(400, 'institutionId is required');

    const groups = await Group.find({ institutionId }).sort({ updatedAt: -1 });

    const formattedGroups = await Promise.all(groups.map(async (g) => {
        const isMember = g.members.some((id: any) => id.toString() === req.user.id);
        let unreadCount = 0;
        let lastMessageText = 'No messages yet';
        let time = '';

        if (isMember) {
            const lastMsg = await GroupMessage.findOne({ groupId: g._id, deletedForMe: { $ne: new mongoose.Types.ObjectId(req.user.id) } }).sort({ timestamp: -1 });
            if (lastMsg) {
                unreadCount = await GroupMessage.countDocuments({ groupId: g._id, seenBy: { $ne: req.user.id } });
                time = new Date(lastMsg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                if (lastMsg.deleted) lastMessageText = 'This message was deleted';
                else if (lastMsg.isSystemMessage) lastMessageText = lastMsg.text;
                else if (lastMsg.attachments && lastMsg.attachments.length > 0) lastMessageText = `📸 ${lastMsg.attachments[0].messageType}`;
                else lastMessageText = lastMsg.text;
            }
        }

        return {
            id: g._id,
            name: g.name,
            description: g.description,
            membersCount: g.members.length,
            avatar: g.avatar,
            lastMessage: lastMessageText,
            time,
            unreadCount,
            isMember
        };
    }));

    res.status(200).json(new ApiResponse(200, formattedGroups, 'Institution Groups fetched'));
});

export const getGroupById = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    
    const group = await Group.findById(id)
        .populate('owner', 'displayName username avatar')
        .populate('admins', 'displayName username avatar')
        .populate('members', 'displayName username avatar')
        .populate('joinRequests', 'displayName username avatar');

    if (!group) throw new ApiError(404, 'Group not found');

    res.status(200).json(new ApiResponse(200, group, 'Group details fetched'));
});

export const searchGroups = asyncHandler(async (req: Request, res: Response) => {
    const q = req.query.q as string;
    if (!q) return res.status(200).json(new ApiResponse(200, [], 'No query'));

    const groups = await Group.find({ name: { $regex: q, $options: 'i' }, privacy: 'Public' });
    
    res.status(200).json(new ApiResponse(200, groups.map(g => ({
        id: g._id,
        name: g.name,
        membersCount: g.members.length,
        avatar: g.avatar,
        isMember: g.members.some((id: any) => id.toString() === req.user.id)
    })), 'Groups searched'));
});

export const getGroupByLink = asyncHandler(async (req: Request, res: Response) => {
    const { link } = req.params;
    if (!link) throw new ApiError(400, 'Group invite link is required');

    const group = await Group.findOne({ inviteLink: link })
        .populate('owner', 'displayName username')
        .populate('admins', 'displayName username');

    if (!group) throw new ApiError(404, 'Group not found');

    const isMember = group.members.some((id: any) => id.toString() === req.user.id);
    const hasRequested = group.joinRequests.some((id: any) => id.toString() === req.user.id);

    res.status(200).json(new ApiResponse(200, {
        id: group._id,
        name: group.name,
        description: group.description,
        avatar: group.avatar,
        privacy: group.privacy,
        membersCount: group.members.length,
        isMember,
        hasRequested
    }, 'Group found by link'));
});

export const createGroup = asyncHandler(async (req: Request, res: Response) => {
    const { name, description, privacy, examFocus, targetYear, institutionId } = req.body;
    const memberIds = req.body.memberIds || req.body['memberIds[]'];
    const file = req.file as any;

    console.log('--- CREATE GROUP REQUEST ---');
    console.log('req.body:', req.body);
    console.log('req.file:', req.file);
    console.log('----------------------------');

    if (!name) throw new ApiError(400, 'Group name is required');

    const members = [new mongoose.Types.ObjectId(req.user.id)];
    
    let parsedMemberIds = memberIds;
    if (parsedMemberIds && !Array.isArray(parsedMemberIds)) {
        parsedMemberIds = [parsedMemberIds];
    }

    if (parsedMemberIds && Array.isArray(parsedMemberIds)) {
        parsedMemberIds.forEach((id: string) => {
            if (id !== req.user.id) members.push(new mongoose.Types.ObjectId(id));
        });
    }

    const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const inviteLink = inviteCode; // Simply storing code as link, e.g. ABX92JK

    const group = await Group.create({
        name,
        description,
        privacy: privacy || 'Public',
        examFocus,
        targetYear,
        avatar: file?.path || null,
        owner: req.user.id,
        admins: [req.user.id],
        members,
        inviteCode,
        inviteLink,
        institutionId: institutionId ? new mongoose.Types.ObjectId(institutionId) : undefined
    });

    // Create system message
    await GroupMessage.create({
        groupId: group._id,
        senderId: req.user.id,
        text: `Group created by ${req.user.name || 'Admin'}`,
        seenBy: members,
        isSystemMessage: true
    });
    
    res.status(201).json(new ApiResponse(201, group, 'Group created'));
});

export const joinGroup = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    
    const group = await Group.findById(id);
    if (!group) throw new ApiError(404, 'Group not found');
    
    if (group.members.some((id: any) => id.toString() === req.user.id)) {
        throw new ApiError(400, 'Already a member');
    }

    if (group.privacy === 'Private') {
        if (group.joinRequests.some((id: any) => id.toString() === req.user.id)) {
            throw new ApiError(400, 'Join request already sent');
        }
        group.joinRequests.push(new mongoose.Types.ObjectId(req.user.id));
        await group.save();
        return res.status(200).json(new ApiResponse(200, null, 'Join request sent'));
    }

    group.members.push(new mongoose.Types.ObjectId(req.user.id));
    await group.save();

    const systemMsg = await GroupMessage.create({
        groupId: group._id,
        senderId: req.user.id,
        text: `${req.user.name || 'A user'} joined the group using invite`,
        seenBy: [req.user.id],
        isSystemMessage: true
    });

    try {
        const io = getIO();
        group.members.forEach((memberId: any) => {
            io.to(memberId.toString()).emit('group_event', { groupId: id, event: 'member_joined', user: req.user.id });
            io.to(memberId.toString()).emit('message_received', { chatId: id, isGroup: true });
        });
    } catch (e) {
        console.error('Socket emit error in joinGroup', e);
    }

    res.status(200).json(new ApiResponse(200, null, 'Joined group'));
});

export const getMessages = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    const group = await Group.findById(id);
    if (!group || !group.members.some((id: any) => id.toString() === req.user.id)) {
        throw new ApiError(403, 'Unauthorized access to group chat');
    }

    const messages = await GroupMessage.find({ groupId: id, deletedForMe: { $ne: new mongoose.Types.ObjectId(req.user.id) } })
        .populate('senderId', 'name avatar')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit);

    const formattedMessages = messages.map(msg => ({
        id: msg._id,
        sender: (msg.senderId as any)._id,
        senderName: (msg.senderId as any).name,
        senderAvatar: (msg.senderId as any).avatar,
        message: msg.deleted ? 'This message was deleted' : msg.text,
        createdAt: msg.timestamp,
        isSystemMessage: msg.isSystemMessage,
        status: msg.seenBy.some((id: any) => id.toString() !== (msg.senderId as any)._id.toString()) ? 'seen' : 'sent',
        deletedForEveryone: msg.deleted,
        messageType: msg.attachments?.length ? msg.attachments[0].messageType : 'text',
        fileUrl: msg.attachments?.length ? msg.attachments[0].fileUrl : null,
        fileName: msg.attachments?.length ? msg.attachments[0].fileName : null
    }));

    res.status(200).json(new ApiResponse(200, formattedMessages, 'Messages fetched'));
});

export const sendMessage = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { message } = req.body;
    const file = req.file as any;

    if (!message && !file) throw new ApiError(400, 'Message or file is required');

    let group = await Group.findById(id);
    if (!group || !group.members.some((id: any) => id.toString() === req.user.id)) {
        throw new ApiError(403, 'Unauthorized');
    }

    if (group.onlyAdminsCanMessage) {
        const isAdmin = group.admins.some((id: any) => id.toString() === req.user.id);
        if (!isAdmin && group.owner.toString() !== req.user.id) {
            throw new ApiError(403, 'Only admins can send messages in this group');
        }
    }

    let attachments = [];
    let messageType = 'text';
    if (file) {
        if (file.mimetype.startsWith('image/')) messageType = 'image';
        else if (file.mimetype.startsWith('video/')) messageType = 'video';
        else if (file.mimetype.startsWith('audio/')) messageType = 'audio';
        else messageType = 'document';
        
        attachments.push({
            fileUrl: file.path,
            fileName: file.originalname,
            fileSize: file.size,
            messageType
        });
    }

    const newMessage = await GroupMessage.create({
        groupId: id,
        senderId: req.user.id,
        text: message || '',
        attachments,
        seenBy: [req.user.id]
    });
    
    await Group.findByIdAndUpdate(id, { updatedAt: new Date() });

    const responseData = {
        id: newMessage._id,
        sender: newMessage.senderId,
        message: newMessage.text,
        status: 'sent',
        createdAt: newMessage.timestamp,
        messageType,
        fileUrl: file?.path,
        fileName: file?.originalname
    };

    try {
        const io = getIO();
        group.members.forEach((memberId: any) => {
            io.to(memberId.toString()).emit('message_received', { chatId: id, isGroup: true, message: responseData });
        });
    } catch (e) {
        console.error('Socket emit error in group sendMessage', e);
    }

    res.status(201).json(new ApiResponse(201, responseData, 'Message sent successfully'));
});

export const markAsRead = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { messageIds } = req.body;

    if (messageIds && messageIds.length > 0) {
        await GroupMessage.updateMany(
            { _id: { $in: messageIds }, groupId: id },
            { $addToSet: { seenBy: req.user.id } }
        );
    } else {
        await GroupMessage.updateMany(
            { groupId: id, seenBy: { $ne: new mongoose.Types.ObjectId(req.user.id) } },
            { $addToSet: { seenBy: req.user.id } }
        );
    }

    try {
        const group = await Group.findById(id);
        if (group) {
            const io = getIO();
            // Emit to all members that messages were seen
            group.members.forEach((memberId: any) => {
                if (memberId.toString() !== req.user.id) {
                    io.to(memberId.toString()).emit('message_seen', { chatId: id, messageIds: messageIds || [] });
                }
            });
        }
    } catch (e) {
        console.error('Socket emit error in group markAsRead', e);
    }

    res.status(200).json(new ApiResponse(200, null, 'Messages marked as read'));
});

export const muteGroup = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { duration } = req.body;
    
    const group = await Group.findById(id);
    if (!group) throw new ApiError(404, 'Group not found');

    group.mutedBy = group.mutedBy.filter((m: any) => m.userId.toString() !== req.user.id);
    if (duration !== 'unmute') {
        let until = null;
        if (duration === '8h') { until = new Date(); until.setHours(until.getHours() + 8); }
        else if (duration === '1w') { until = new Date(); until.setDate(until.getDate() + 7); }
        group.mutedBy.push({ userId: new mongoose.Types.ObjectId(req.user.id), until });
    }
    await group.save();
    res.status(200).json(new ApiResponse(200, null, 'Group muted'));
});

export const archiveGroup = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const group = await Group.findById(id);
    if (!group) throw new ApiError(404, 'Group not found');

    const index = group.archivedBy.findIndex((u: any) => u.toString() === req.user.id);
    if (index === -1) group.archivedBy.push(new mongoose.Types.ObjectId(req.user.id));
    else group.archivedBy.splice(index, 1);
    
    await group.save();
    res.status(200).json(new ApiResponse(200, null, index === -1 ? 'Group archived' : 'Group unarchived'));
});

export const pinGroup = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const group = await Group.findById(id);
    if (!group) throw new ApiError(404, 'Group not found');

    const index = group.pinnedBy.findIndex((u: any) => u.toString() === req.user.id);
    if (index === -1) group.pinnedBy.push(new mongoose.Types.ObjectId(req.user.id));
    else group.pinnedBy.splice(index, 1);
    
    await group.save();
    res.status(200).json(new ApiResponse(200, null, index === -1 ? 'Group pinned' : 'Group unpinned'));
});

export const leaveGroup = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const group = await Group.findById(id);
    if (!group) throw new ApiError(404, 'Group not found');

    if (group.owner.toString() === req.user.id) {
        throw new ApiError(400, 'Owner cannot leave the group. Transfer ownership first or delete the group.');
    }

    group.members = group.members.filter((m: any) => m.toString() !== req.user.id);
    group.admins = group.admins.filter((a: any) => a.toString() !== req.user.id);
    await group.save();

    await GroupMessage.create({
        groupId: group._id,
        senderId: req.user.id,
        text: `${req.user.name || 'A user'} left the group.`,
        seenBy: [req.user.id],
        isSystemMessage: true
    });

    res.status(200).json(new ApiResponse(200, null, 'Left group successfully'));
});

export const removeMember = asyncHandler(async (req: Request, res: Response) => {
    const { id, userId } = req.params;
    const group = await Group.findById(id);
    if (!group) throw new ApiError(404, 'Group not found');

    const isOwner = group.owner.toString() === req.user.id;
    const isAdmin = group.admins.some((id: any) => id.toString() === req.user.id);

    if (!isOwner && !isAdmin) {
        throw new ApiError(403, 'Only admins can remove members');
    }

    if (group.owner.toString() === userId) {
        throw new ApiError(400, 'Owner cannot be removed');
    }

    group.members = group.members.filter((m: any) => m.toString() !== userId);
    group.admins = group.admins.filter((a: any) => a.toString() !== userId);
    await group.save();

    await GroupMessage.create({
        groupId: group._id,
        senderId: req.user.id,
        text: `A member was removed by an admin`,
        seenBy: group.members,
        isSystemMessage: true
    });

    res.status(200).json(new ApiResponse(200, null, 'Member removed successfully'));
});

export const deleteGroup = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const group = await Group.findById(id);
    if (!group) throw new ApiError(404, 'Group not found');

    if (group.owner.toString() !== req.user.id) {
        throw new ApiError(403, 'Only the owner can delete the group');
    }

    await GroupMessage.deleteMany({ groupId: id });
    await Group.findByIdAndDelete(id);

    res.status(200).json(new ApiResponse(200, null, 'Group deleted successfully'));
});

export const reportGroup = asyncHandler(async (req: Request, res: Response) => {
    const { groupId, reason, description } = req.body;
    if (!groupId || !reason) throw new ApiError(400, 'Group ID and reason are required');

    console.log(`[REPORT GROUP] Reporter: ${req.user.id}, Group: ${groupId}, Reason: ${reason}, Desc: ${description}`);
    console.log(`[EMAIL] Sending report to ${process.env.ADMIN_EMAIL || 'admin@mindovia.com'}`);

    res.status(200).json(new ApiResponse(200, null, 'Group reported successfully'));
});

export const respondToGroupRequest = asyncHandler(async (req: Request, res: Response) => {
    const { id, userId } = req.params;
    const { action } = req.body; // 'accept' or 'decline'

    const group = await Group.findById(id);
    if (!group) throw new ApiError(404, 'Group not found');

    if (!group.admins.some((id: any) => id.toString() === req.user.id) && group.owner.toString() !== req.user.id) {
        throw new ApiError(403, 'Only admins can manage requests');
    }

    const requestIndex = group.joinRequests.findIndex((u: any) => u.toString() === userId);
    if (requestIndex === -1) throw new ApiError(404, 'Join request not found');

    group.joinRequests.splice(requestIndex, 1);

    if (action === 'accept') {
        if (!group.members.some((id: any) => id.toString() === userId)) {
            group.members.push(new mongoose.Types.ObjectId(userId));
        }
        await group.save();

        await GroupMessage.create({
            groupId: group._id,
            senderId: userId,
            text: `A user's join request was approved`,
            seenBy: [userId],
            isSystemMessage: true
        });

        res.status(200).json(new ApiResponse(200, null, 'Join request accepted'));
    } else {
        await group.save();
        res.status(200).json(new ApiResponse(200, null, 'Join request declined'));
    }
});
export const updateGroupSettings = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { name, description, privacy, onlyAdminsCanMessage, onlyAdminsCanEditInfo, onlyAdminsCanInvite } = req.body;

    const group = await Group.findById(id);
    if (!group) throw new ApiError(404, 'Group not found');

    const isAdmin = group.admins.some((id: any) => id.toString() === req.user.id);
    const isOwner = group.owner.toString() === req.user.id;
    const isMember = group.members.some((id: any) => id.toString() === req.user.id);

    // Determine what they are trying to edit
    const isEditingSettings = privacy || onlyAdminsCanMessage !== undefined || onlyAdminsCanEditInfo !== undefined || onlyAdminsCanInvite !== undefined;
    const isEditingInfo = name || description !== undefined;

    if (isEditingSettings && !isAdmin && !isOwner) {
        throw new ApiError(403, 'Only admins and owners can edit group settings');
    }

    if (isEditingInfo && group.onlyAdminsCanEditInfo && !isOwner && !isAdmin) {
        throw new ApiError(403, 'Only admins can edit group info');
    }
    
    if (isEditingInfo && !isMember) {
        throw new ApiError(403, 'You must be a member to edit group info');
    }

    if (name) group.name = name;
    if (description !== undefined) group.description = description;
    if (privacy) group.privacy = privacy;
    if (onlyAdminsCanMessage !== undefined) group.onlyAdminsCanMessage = onlyAdminsCanMessage;
    if (onlyAdminsCanEditInfo !== undefined) group.onlyAdminsCanEditInfo = onlyAdminsCanEditInfo;
    if (onlyAdminsCanInvite !== undefined) group.onlyAdminsCanInvite = onlyAdminsCanInvite;

    await group.save();

    try {
        const io = getIO();
        group.members.forEach((memberId: any) => {
            io.to(memberId.toString()).emit('group_settings_updated', { groupId: id, group });
        });
    } catch (e) {
        console.error('Socket emit error in updateGroupSettings', e);
    }

    res.status(200).json(new ApiResponse(200, group, 'Group settings updated'));
});

export const manageAdmin = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { userId, action } = req.body; // action: 'promote' or 'demote'

    const group = await Group.findById(id);
    if (!group) throw new ApiError(404, 'Group not found');

    // Only owner can promote/demote admins
    if (group.owner.toString() !== req.user.id) {
        throw new ApiError(403, 'Only the group owner can manage admins');
    }

    const targetObjectId = new mongoose.Types.ObjectId(userId);

    if (action === 'promote') {
        if (!group.admins.includes(targetObjectId)) {
            group.admins.push(targetObjectId);
        }
    } else if (action === 'demote') {
        group.admins = group.admins.filter((adminId: mongoose.Types.ObjectId) => adminId.toString() !== userId);
    }

    await group.save();

    res.status(200).json(new ApiResponse(200, group, `User ${action}d successfully`));
});

export const deleteGroupMessage = asyncHandler(async (req: Request, res: Response) => {
    const { id, messageId } = req.params;
    const { type } = req.body;

    const message = await GroupMessage.findOne({ _id: messageId, groupId: id });
    if (!message) throw new ApiError(404, 'Message not found');

    if (type === 'everyone') {
        const group = await Group.findById(id);
        if (!group) throw new ApiError(404, 'Group not found');
        
        const isAdmin = group.admins.some((adminId: any) => adminId.toString() === req.user.id) || group.owner.toString() === req.user.id;
        
        if (message.senderId.toString() !== req.user.id && !isAdmin) {
            throw new ApiError(403, 'Can only delete own messages for everyone unless admin');
        }
        message.deleted = true;
    } else {
        if (!message.deletedForMe) {
            message.deletedForMe = [];
        }
        if (!message.deletedForMe.some((userId: any) => userId.toString() === req.user.id)) {
            message.deletedForMe.push(new mongoose.Types.ObjectId(req.user.id));
        }
    }

    await message.save();
    
    // Emit message_deleted event to sync real-time deletion
    try {
        const io = getIO();
        if (type === 'everyone') {
            const group = await Group.findById(id);
            if (group) {
                group.members.forEach((memberId: any) => {
                    io.to(memberId.toString()).emit('message_deleted', { chatId: id, messageId, type });
                });
            }
        } else {
            // For 'me', we only need to sync the user's other devices
            io.to(req.user.id).emit('message_deleted', { chatId: id, messageId, type });
        }
    } catch (e) {
        console.error('Socket emit error in deleteGroupMessage', e);
    }

    res.status(200).json(new ApiResponse(200, null, 'Message deleted'));
});
