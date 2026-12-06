import { Request, Response } from 'express';
import Chat from '../models/Chat';
import Message from '../models/Message';
import User from '../models/User';
import Contact from '../models/Contact';
import MessageRequest from '../models/MessageRequest';
import UserSettings from '../models/UserSettings';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import mongoose from 'mongoose';
import { getIO } from '../socket';

export const getChats = asyncHandler(async (req: Request, res: Response) => {
    const isArchived = req.query.archived === 'true';
    const isMuted = req.query.muted === 'true';

    // Normal chat list should only show accepted chats or chats initiated without request restrictions
    const query: any = {
        participants: req.user.id,
        deletedBy: { $ne: req.user.id }
    };

    if (isArchived) {
        query.archivedBy = req.user.id;
    } else {
        query.archivedBy = { $ne: req.user.id };
    }

    if (isMuted) {
        query['mutedBy.userId'] = req.user.id;
    }

    const chats = await Chat.find(query)
        .populate('participants', 'name avatar isOnline lastSeen')
        .sort({ lastMessageTime: -1 });

    const formattedChats = await Promise.all(chats.map(async (c) => {
        const other = (c.participants as any[]).find(p => p._id.toString() !== req.user.id);
        const unreadCount = await Message.countDocuments({ 
            conversationId: c._id, 
            receiverId: req.user.id, 
            seenAt: null 
        });

        const lastMsg = await Message.findOne({ 
            conversationId: c._id, 
            deletedForMe: { $ne: req.user.id } 
        }).sort({ timestamp: -1 });

        let lastMessageText = 'No messages yet';
        if (lastMsg) {
            if (lastMsg.deletedForEveryone) lastMessageText = 'This message was deleted';
            else if (lastMsg.attachments && lastMsg.attachments.length > 0) lastMessageText = `📸 ${lastMsg.attachments[0].messageType}`;
            else lastMessageText = lastMsg.text;
        }

        return {
            id: c._id,
            partnerId: other ? other._id : null,
            name: other ? other.name : 'Unknown User',
            avatar: other ? other.avatar : null,
            isOnline: other ? other.isOnline : false,
            lastSeen: other ? other.lastSeen : null,
            time: lastMsg ? new Date(lastMsg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : (c.lastMessageTime ? new Date(c.lastMessageTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''),
            lastMessage: lastMessageText,
            isMuted: c.mutedBy?.some((m: any) => m.userId.toString() === req.user.id && (!m.until || m.until > new Date())),
            isArchived: c.archivedBy?.some((id: any) => id.toString() === req.user.id),
            unreadCount
        };
    }));

    res.status(200).json(new ApiResponse(200, formattedChats, 'Chats fetched'));
});

export const searchChats = asyncHandler(async (req: Request, res: Response) => {
    const q = req.query.q as string;
    if (!q) return res.status(200).json(new ApiResponse(200, [], 'No query'));

    const chats = await Chat.find({ participants: req.user.id }).populate('participants', 'name avatar');
    const matchedChats = chats.filter(c => {
        const other = (c.participants as any[]).find(p => p._id.toString() !== req.user.id);
        if (other && other.name.toLowerCase().includes(q.toLowerCase())) return true;
        if (c.lastMessage && c.lastMessage.toLowerCase().includes(q.toLowerCase())) return true;
        return false;
    });

    res.status(200).json(new ApiResponse(200, matchedChats.map(c => {
        const other = (c.participants as any[]).find(p => p._id.toString() !== req.user.id);
        return {
            id: c._id,
            partnerId: other?._id,
            name: other?.name,
            avatar: other?.avatar,
            lastMessage: c.lastMessage
        };
    }), 'Chats searched'));
});

export const createChat = asyncHandler(async (req: Request, res: Response) => {
    const { partnerId } = req.body;
    if (!partnerId) throw new ApiError(400, 'Partner ID is required');
    if (partnerId === req.user.id) {
        // Can always chat with oneself
        let chat = await Chat.findOne({ participants: { $all: [req.user.id, req.user.id], $size: 2 } });
        if (!chat) chat = await Chat.create({ participants: [req.user.id, req.user.id], status: 'accepted', initiatedBy: req.user.id });
        return res.status(200).json(new ApiResponse(200, chat, 'Chat fetched'));
    }

    const sender = await User.findById(req.user.id);
    const receiver = await User.findById(partnerId);
    if (!receiver) throw new ApiError(404, 'Partner not found');

    if (sender?.blockedUsers.some((id: any) => id.toString() === partnerId)) throw new ApiError(403, 'You have blocked this user');
    if (receiver?.blockedUsers.some((id: any) => id.toString() === req.user.id)) throw new ApiError(403, 'blocked_by_user');

    const isContact = await Contact.findOne({
        $or: [
            { userOne: req.user.id, userTwo: partnerId },
            { userOne: partnerId, userTwo: req.user.id }
        ]
    });

    const receiverSettings = await UserSettings.findOne({ userId: partnerId });
    const privacySetting = receiverSettings?.privacyMessageMe || 'everyone';

    if (privacySetting === 'nobody') {
        throw new ApiError(403, 'blocked_by_user');
    }

    // Check if chat already exists
    let chat = await Chat.findOne({ participants: { $all: [req.user.id, partnerId], $size: 2 } });
    if (chat) {
        return res.status(200).json(new ApiResponse(200, chat, 'Chat fetched'));
    }

    if (privacySetting === 'contacts' && !isContact) {
        // Must send a request
        throw new ApiError(403, 'requires_request');
    }

    // Allowed to create chat directly
    chat = await Chat.create({
        participants: [req.user.id, partnerId],
        status: 'accepted',
        initiatedBy: req.user.id
    });
    
    try {
        const io = getIO();
        io.to(partnerId.toString()).emit('chat_created', chat);
    } catch (e) {
        console.error('Socket emit error in createChat', e);
    }
    
    res.status(200).json(new ApiResponse(200, chat, 'Chat created'));
});

// New logic for Message Requests
export const createMessageRequest = asyncHandler(async (req: Request, res: Response) => {
    const { receiverId, message } = req.body;
    if (!receiverId || !message) throw new ApiError(400, 'Receiver ID and message are required');

    const sender = await User.findById(req.user.id);
    const receiver = await User.findById(receiverId);
    if (!receiver) throw new ApiError(404, 'User not found');

    if (sender?.blockedUsers.some((id: any) => id.toString() === receiverId)) throw new ApiError(403, 'You have blocked this user');
    if (receiver?.blockedUsers.some((id: any) => id.toString() === req.user.id)) throw new ApiError(403, 'blocked_by_user');

    const receiverSettings = await UserSettings.findOne({ userId: receiverId });
    if (receiverSettings?.privacyMessageMe === 'nobody') {
        throw new ApiError(403, 'blocked_by_user');
    }

    // Check existing request
    const existingReq = await MessageRequest.findOne({ senderId: req.user.id, receiverId });
    if (existingReq) {
        if (existingReq.status === 'blocked') throw new ApiError(403, 'blocked_by_user');
        return res.status(200).json(new ApiResponse(200, existingReq, 'Request already exists'));
    }

    const newReq = await MessageRequest.create({
        senderId: req.user.id,
        receiverId,
        firstMessage: message,
        status: 'pending'
    });

    // TODO: emit socket event 'message_request_created', 'message_request_received'
    
    res.status(201).json(new ApiResponse(201, newReq, 'Message request sent'));
});

export const getMessages = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    const chat = await Chat.findById(id);
    if (!chat || !chat.participants.some((id: any) => id.toString() === req.user.id)) {
        throw new ApiError(403, 'Unauthorized access to chat');
    }

    const messages = await Message.find({ conversationId: id, deletedForMe: { $ne: new mongoose.Types.ObjectId(req.user.id) } })
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit);

    const formattedMessages = messages.map(msg => ({
        id: msg._id,
        sender: msg.senderId,
        message: msg.deletedForEveryone ? 'This message was deleted' : msg.text,
        status: msg.seenAt ? 'seen' : msg.deliveredAt ? 'delivered' : 'sent',
        createdAt: msg.timestamp,
        deletedForEveryone: msg.deletedForEveryone,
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

    let chat = await Chat.findById(id);
    if (!chat) throw new ApiError(404, 'Chat not found');
    
    if (!chat.participants.some((id: any) => id.toString() === req.user.id)) {
        throw new ApiError(403, 'Unauthorized');
    }

    const partnerId = chat.participants.find((p: any) => p.toString() !== req.user.id) || req.user.id;
    
    const sender = await User.findById(req.user.id);
    const receiver = await User.findById(partnerId);
    
    if (sender?.blockedUsers.some((id: any) => id.toString() === partnerId)) throw new ApiError(403, 'You have blocked this user');
    if (receiver?.blockedUsers.some((id: any) => id.toString() === req.user.id)) throw new ApiError(403, 'You have been blocked by this user');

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

    const newMessage = await Message.create({
        conversationId: id,
        senderId: req.user.id,
        receiverId: partnerId,
        text: message || '',
        attachments,
        deliveredAt: partnerId === req.user.id ? new Date() : undefined
    });

    let lastMsgText = message;
    if (file) lastMsgText = 'Attachment';

    await Chat.findByIdAndUpdate(id, {
        lastMessage: lastMsgText,
        lastMessageTime: new Date()
    });

    const responseData = {
        id: newMessage._id,
        sender: newMessage.senderId,
        message: newMessage.text,
        status: 'sent',
        createdAt: newMessage.timestamp,
        deletedForEveryone: false,
        messageType,
        fileUrl: file?.path,
        fileName: file?.originalname
    };
    
    // Emit socket event to both users
    try {
        const io = getIO();
        chat.participants.forEach((pId: any) => {
            io.to(pId.toString()).emit('message_received', { chatId: id, message: responseData });
        });
    } catch (e) {
        console.error('Socket emit error in sendMessage', e);
    }

    res.status(201).json(new ApiResponse(201, responseData, 'Message sent successfully'));
});

export const markAsRead = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { messageIds } = req.body;

    if (messageIds && messageIds.length > 0) {
        await Message.updateMany(
            { _id: { $in: messageIds }, conversationId: id, receiverId: req.user.id, seenAt: null },
            { seenAt: new Date() }
        );
    } else {
        await Message.updateMany(
            { conversationId: id, receiverId: req.user.id, seenAt: null },
            { seenAt: new Date() }
        );
    }

    try {
        const chat = await Chat.findById(id);
        if (chat) {
            const partnerId = chat.participants.find((p: any) => p.toString() !== req.user.id);
            if (partnerId) {
                const io = getIO();
                io.to(partnerId.toString()).emit('message_seen', { chatId: id, messageIds: messageIds || [] });
            }
        }
    } catch (e) {
        console.error('Socket emit error in markAsRead', e);
    }

    res.status(200).json(new ApiResponse(200, null, 'Messages marked as read'));
});

export const deleteMessage = asyncHandler(async (req: Request, res: Response) => {
    const { id, messageId } = req.params;
    const { type } = req.body;

    const chat = await Chat.findOne({ _id: id, participants: req.user.id });
    if (!chat) throw new ApiError(403, 'Not a participant of this conversation');

    const message = await Message.findOne({ _id: messageId, conversationId: id });
    if (!message) throw new ApiError(404, 'Message not found');

    if (type === 'everyone') {
        if (message.senderId.toString() !== req.user.id) {
            throw new ApiError(403, 'Can only delete own messages for everyone');
        }
        message.deletedForEveryone = true;
    } else {
        if (!message.deletedForMe.some((id: any) => id.toString() === req.user.id)) {
            message.deletedForMe.push(new mongoose.Types.ObjectId(req.user.id));
        }
    }

    await message.save();

    try {
        const io = getIO();
        if (type === 'everyone') {
            const chat = await Chat.findById(id);
            if (chat) {
                chat.participants.forEach((pId: any) => {
                    io.to(pId.toString()).emit('message_deleted', { chatId: id, messageId, type });
                });
            }
        } else {
            io.to(req.user.id).emit('message_deleted', { chatId: id, messageId, type });
        }
    } catch (e) {
        console.error('Socket emit error in deleteMessage', e);
    }

    res.status(200).json(new ApiResponse(200, null, 'Message deleted'));
});

export const deleteChat = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const chat = await Chat.findById(id);
    if (!chat) throw new ApiError(404, 'Chat not found');

    if (!chat.deletedBy.some((id: any) => id.toString() === req.user.id)) {
        chat.deletedBy.push(new mongoose.Types.ObjectId(req.user.id));
        await chat.save();
    }

    if (chat.deletedBy.length === chat.participants.length) {
        await Chat.findByIdAndDelete(id);
        await Message.deleteMany({ conversationId: id });
    }

    res.status(200).json(new ApiResponse(200, null, 'Chat deleted successfully'));
});

export const muteChat = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { duration } = req.body;
    
    const chat = await Chat.findById(id);
    if (!chat) throw new ApiError(404, 'Chat not found');

    chat.mutedBy = chat.mutedBy.filter((m: any) => m.userId.toString() !== req.user.id);

    if (duration !== 'unmute') {
        let until = null;
        if (duration === '8h') {
            until = new Date();
            until.setHours(until.getHours() + 8);
        } else if (duration === '1w') {
            until = new Date();
            until.setDate(until.getDate() + 7);
        }
        chat.mutedBy.push({ userId: new mongoose.Types.ObjectId(req.user.id), until });
    }

    await chat.save();
    res.status(200).json(new ApiResponse(200, null, 'Mute settings updated'));
});

export const archiveChat = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const chat = await Chat.findById(id);
    if (!chat) throw new ApiError(404, 'Chat not found');

    const userId = new mongoose.Types.ObjectId(req.user.id);
    const index = chat.archivedBy.findIndex((u: any) => u.toString() === userId.toString());

    if (index === -1) {
        chat.archivedBy.push(userId);
    } else {
        chat.archivedBy.splice(index, 1);
    }

    await chat.save();
    res.status(200).json(new ApiResponse(200, null, index === -1 ? 'Chat archived' : 'Chat unarchived'));
});

export const blockUser = asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.params;
    
    const user = await User.findById(req.user.id);
    if (!user) throw new ApiError(404, 'User not found');

    const blockId = new mongoose.Types.ObjectId(userId);
    const index = user.blockedUsers.findIndex(id => id.toString() === blockId.toString());

    if (index === -1) {
        user.blockedUsers.push(blockId);
        // Also reject pending requests
        await MessageRequest.updateMany(
            { senderId: blockId, receiverId: req.user.id, status: 'pending' },
            { status: 'blocked' }
        );
    } else {
        user.blockedUsers.splice(index, 1);
    }

    await user.save();
    res.status(200).json(new ApiResponse(200, null, index === -1 ? 'User blocked' : 'User unblocked'));
});

export const reportUser = asyncHandler(async (req: Request, res: Response) => {
    res.status(200).json(new ApiResponse(200, null, 'Report submitted successfully'));
});

export const getMessageRequests = asyncHandler(async (req: Request, res: Response) => {
    const requests = await MessageRequest.find({
        receiverId: req.user.id,
        status: 'pending'
    }).populate('senderId', 'name avatar publicId');

    const formattedRequests = requests.map(r => {
        const sender = r.senderId as any;
        return {
            id: r._id,
            partnerId: sender?._id,
            name: sender?.name,
            avatar: sender?.avatar,
            firstMessage: r.firstMessage,
            time: r.createdAt
        };
    });

    res.status(200).json(new ApiResponse(200, formattedRequests, 'Message requests fetched'));
});

export const respondToRequest = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { action } = req.body; // 'accept', 'reject', 'block'

    const mReq = await MessageRequest.findOne({ _id: id, receiverId: req.user.id, status: 'pending' });
    if (!mReq) throw new ApiError(404, 'Request not found');

    if (action === 'accept') {
        mReq.status = 'accepted';
        await mReq.save();

        // Create Chat
        const chat = await Chat.create({
            participants: [mReq.senderId, mReq.receiverId],
            status: 'accepted',
            initiatedBy: mReq.senderId,
            lastMessage: mReq.firstMessage,
            lastMessageTime: mReq.createdAt
        });

        // Insert first message
        await Message.create({
            conversationId: chat._id,
            senderId: mReq.senderId,
            receiverId: mReq.receiverId,
            text: mReq.firstMessage,
            timestamp: mReq.createdAt
        });

        // Create Contact relationship
        await Contact.create({
            userOne: mReq.senderId,
            userTwo: mReq.receiverId
        });

        // TODO: emit socket event 'message_request_accepted', 'contact_created'

        res.status(200).json(new ApiResponse(200, chat, 'Request accepted'));
    } else if (action === 'reject') {
        await MessageRequest.findByIdAndDelete(id);
        res.status(200).json(new ApiResponse(200, null, 'Request declined'));
    } else if (action === 'block') {
        mReq.status = 'blocked';
        await mReq.save();
        
        const user = await User.findById(req.user.id);
        if (user && !user.blockedUsers.includes(mReq.senderId)) {
            user.blockedUsers.push(mReq.senderId);
            await user.save();
        }
        res.status(200).json(new ApiResponse(200, null, 'Request blocked'));
    } else {
        throw new ApiError(400, 'Invalid action');
    }
});
