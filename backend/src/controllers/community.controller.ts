import { Request, Response } from 'express';
import Comment from '../models/Comment';
import CommunityPost from '../models/CommunityPost';
import Chat from '../models/Chat';
import Group from '../models/Group';
import Message from '../models/Message';
import User from '../models/User';
import Block from '../models/Block';
import Report from '../models/Report';
import ArchivedChat from '../models/ArchivedChat';
import MutedChat from '../models/MutedChat';
import UserSettings from '../models/UserSettings';
import MessageRequest from '../models/MessageRequest';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';
import { decryptText, encryptText } from '../utils/encryption';

export const getPosts = asyncHandler(async (req: Request, res: Response) => {
    const posts = await CommunityPost.find().populate('author', 'name avatar').sort({ createdAt: -1 });
    res.status(200).json(new ApiResponse(200, posts, 'Posts fetched'));
});

export const createPost = asyncHandler(async (req: Request, res: Response) => {
    const post = await CommunityPost.create({ content: req.body.content, author: req.user.id });
    res.status(201).json(new ApiResponse(201, post, 'Post created'));
});

export const updatePost = asyncHandler(async (req: Request, res: Response) => {
    const post = await CommunityPost.findOneAndUpdate({ _id: req.params.id, author: req.user.id }, { content: req.body.content }, { new: true });
    if (!post) throw new ApiError(404, 'Post not found or unauthorized');
    res.status(200).json(new ApiResponse(200, post, 'Post updated'));
});

export const deletePost = asyncHandler(async (req: Request, res: Response) => {
    const post = await CommunityPost.findOneAndDelete({ _id: req.params.id, author: req.user.id });
    if (!post) throw new ApiError(404, 'Post not found or unauthorized');
    res.status(200).json(new ApiResponse(200, null, 'Post deleted'));
});

export const getChats = asyncHandler(async (req: Request, res: Response) => {
    const isArchivedReq = req.query.archived === 'true';
    
    // Get archived chats
    const archivedChats = await ArchivedChat.find({ userId: req.user.id, archived: true }).select('chatId');
    const archivedChatIds = archivedChats.map(a => a.chatId.toString());

    const chats = await Chat.find({ hiddenFor: { $ne: req.user.id } }).populate('participants', 'name isOnline lastSeen avatar');
    
    let filteredChats = chats.filter(c => {
        const isArchived = archivedChatIds.includes(c._id.toString());
        return isArchivedReq ? isArchived : !isArchived;
    });

    const formattedChats = await Promise.all(filteredChats.map(async (c) => {
        const other = (c.participants as any[]).find(p => p._id.toString() !== req.user?.id) || c.participants[0];
        
        const lastMsg = await Message.findOne({ chat: c._id, deletedFor: { $ne: req.user.id } }).sort({ createdAt: -1 });
        let decryptedLastMsg = 'No messages';
        
        if (lastMsg) {
            if (lastMsg.deletedForEveryone) {
                decryptedLastMsg = 'This message was deleted';
            } else if (lastMsg.messageType !== 'text') {
                decryptedLastMsg = `📸 ${lastMsg.messageType}`;
            } else {
                try {
                    decryptedLastMsg = decryptText({
                        encryptedMessage: lastMsg.encryptedMessage,
                        iv: lastMsg.iv,
                        authTag: lastMsg.authTag
                    });
                } catch (error) {
                    decryptedLastMsg = '[Encrypted Message]';
                }
            }
        }

        return {
            id: c._id,
            partnerId: other ? other._id : null,
            name: other ? other.name : 'Unknown User',
            isOnline: other ? other.isOnline : false,
            lastSeen: other ? other.lastSeen : null,
            avatar: other ? other.avatar : null,
            time: lastMsg ? new Date(lastMsg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now',
            lastMessage: decryptedLastMsg,
            unreadCount: c.unreadCount
        };
    }));
    res.status(200).json(new ApiResponse(200, formattedChats, 'Chats fetched'));
});

export const getGroups = asyncHandler(async (req: Request, res: Response) => {
    const groups = await Group.find();
    const formattedGroups = groups.map(g => ({
        id: g._id,
        name: g.name,
        membersCount: g.membersCount,
        description: g.description
    }));
    res.status(200).json(new ApiResponse(200, formattedGroups, 'Groups fetched'));
});

export const getChatMessages = asyncHandler(async (req: Request, res: Response) => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;

    const messages = await Message.find({ chat: req.params.id, deletedFor: { $ne: req.user.id } })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

    if (page === 1) {
        // Reset unread count when messages are fetched (assuming reading chat)
        await Chat.findByIdAndUpdate(req.params.id, { unreadCount: 0 });
    }

    // Decrypt messages before sending to client
    const decryptedMessages = messages.map(msg => {
        if (msg.deletedForEveryone) {
            return {
                id: msg._id,
                sender: msg.sender,
                message: 'This message was deleted',
                status: msg.status,
                createdAt: msg.createdAt,
                deletedForEveryone: true
            };
        }

        try {
            const rawMessage = decryptText({
                encryptedMessage: msg.encryptedMessage,
                iv: msg.iv,
                authTag: msg.authTag
            });
            return {
                id: msg._id,
                sender: msg.sender,
                message: rawMessage,
                status: msg.status,
                createdAt: msg.createdAt,
                deletedForEveryone: false
            };
        } catch (error) {
            console.error('Decryption failed for message:', msg._id);
            return {
                id: msg._id,
                sender: msg.sender,
                message: '[Encrypted Message Unreadable]',
                status: msg.status,
                createdAt: msg.createdAt,
                deletedForEveryone: false
            };
        }
    });

    // We send messages newest-first, allowing the frontend to use inverted FlatList for seamless pagination
    const mapped = decryptedMessages.map(msg => {
        const fullMsg: any = { ...msg };
        const raw = messages.find(m => m._id.toString() === msg.id?.toString());
        if (raw) {
            fullMsg.messageType = raw.messageType;
            fullMsg.fileUrl = raw.fileUrl;
            fullMsg.fileName = raw.fileName;
            fullMsg.fileSize = raw.fileSize;
        }
        return fullMsg;
    });

    res.status(200).json(new ApiResponse(200, mapped, 'Messages fetched'));
});

export const sendMessage = asyncHandler(async (req: Request, res: Response) => {
    const chatId = req.params.id;
    const userId = req.user.id;
    const { message } = req.body;
    
    // Support file uploads
    const file = req.file as any;

    if (!message && !file) throw new ApiError(400, 'Message or file is required');

    // Check block status
    const chat = await Chat.findById(chatId);
    if (!chat) throw new ApiError(404, 'Chat not found');
    
    const otherParticipant = chat.participants.find((p: any) => p.toString() !== userId);
    if (otherParticipant) {
        const block = await Block.findOne({ 
            $or: [
                { blockerId: userId, blockedUserId: otherParticipant },
                { blockerId: otherParticipant, blockedUserId: userId }
            ]
        });
        if (block) throw new ApiError(403, 'Cannot send message to this user');
    }

    let encryptedData = { encryptedMessage: '', iv: '', authTag: '' };
    if (message) {
        encryptedData = encryptText(message);
    } else {
        encryptedData = encryptText('File attachment');
    }

    let messageType = 'text';
    if (file) {
        if (file.mimetype.startsWith('image/')) messageType = 'image';
        else if (file.mimetype.startsWith('video/')) messageType = 'video';
        else if (file.mimetype.startsWith('audio/')) messageType = 'audio';
        else messageType = 'document';
    }

    const newMessage = await Message.create({
        chat: chatId,
        sender: userId,
        encryptedMessage: encryptedData.encryptedMessage,
        iv: encryptedData.iv,
        authTag: encryptedData.authTag,
        status: 'sent',
        messageType,
        fileUrl: file?.path,
        fileName: file?.originalname,
        fileSize: file?.size
    });

    // Unhide and unarchive chat for both users
    await Chat.findByIdAndUpdate(chatId, { 
        $inc: { unreadCount: 1 },
        $set: { hiddenFor: [] } // re-appear
    });
    await ArchivedChat.updateMany({ chatId, archived: true }, { archived: false });

    res.status(201).json(new ApiResponse(201, {
        id: newMessage._id,
        sender: userId,
        message: message || '',
        status: newMessage.status,
        createdAt: newMessage.createdAt,
        deletedForEveryone: false,
        messageType: newMessage.messageType,
        fileUrl: newMessage.fileUrl,
        fileName: newMessage.fileName,
        fileSize: newMessage.fileSize
    }, 'Message sent successfully'));
});

export const deleteMessage = asyncHandler(async (req: Request, res: Response) => {
    const { id: chatId, messageId } = req.params;
    const { type } = req.body; // 'me' or 'everyone'
    const userId = req.user.id;

    const message = await Message.findOne({ _id: messageId, chat: chatId });
    if (!message) throw new ApiError(404, 'Message not found');

    if (type === 'everyone') {
        if (message.sender.toString() !== userId) {
            throw new ApiError(403, 'You can only delete your own messages for everyone');
        }
        message.deletedForEveryone = true;
    } else if (type === 'me') {
        if (!message.deletedFor.includes(userId)) {
            message.deletedFor.push(userId);
        }
    } else {
        throw new ApiError(400, 'Invalid delete type');
    }

    await message.save();
    res.status(200).json(new ApiResponse(200, null, 'Message deleted successfully'));
});

export const deleteChat = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    await Chat.findByIdAndUpdate(id, { $addToSet: { hiddenFor: req.user.id } });
    res.status(200).json(new ApiResponse(200, null, 'Chat deleted successfully'));
});

export const archiveChat = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    await ArchivedChat.findOneAndUpdate(
        { userId: req.user.id, chatId: id },
        { archived: true },
        { upsert: true }
    );
    res.status(200).json(new ApiResponse(200, null, 'Chat archived successfully'));
});

export const muteChat = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { duration } = req.body; // e.g. 8 (hours), 168 (1 week), -1 (always)
    
    let muteUntil = new Date();
    if (duration === -1) {
        muteUntil.setFullYear(muteUntil.getFullYear() + 100);
    } else {
        muteUntil.setHours(muteUntil.getHours() + parseInt(duration));
    }

    await MutedChat.findOneAndUpdate(
        { userId: req.user.id, chatId: id },
        { muteUntil },
        { upsert: true }
    );
    res.status(200).json(new ApiResponse(200, null, 'Chat muted successfully'));
});

export const blockUser = asyncHandler(async (req: Request, res: Response) => {
    const { id: blockedUserId } = req.params;
    await Block.create({ blockerId: req.user.id, blockedUserId });
    res.status(200).json(new ApiResponse(200, null, 'User blocked successfully'));
});

export const reportUser = asyncHandler(async (req: Request, res: Response) => {
    const { id: reportedUserId } = req.params;
    const { reason, description } = req.body;
    await Report.create({ reporterId: req.user.id, reportedUserId, reason, description });
    res.status(201).json(new ApiResponse(201, null, 'Report submitted successfully'));
});

export const getUserProfile = asyncHandler(async (req: Request, res: Response) => {
    const user = await User.findById(req.params.id).select('name avatar isOnline lastSeen');
    if (!user) throw new ApiError(404, 'User not found');
    res.status(200).json(new ApiResponse(200, user, 'Profile fetched'));
});

export const searchChats = asyncHandler(async (req: Request, res: Response) => {
    const q = req.query.q as string;
    if (!q) return res.status(200).json(new ApiResponse(200, [], 'No query'));
    
    const chats = await Chat.find({ hiddenFor: { $ne: req.user.id } }).populate('participants', 'name avatar');
    const matchedChats = chats.filter(c => {
        const other = (c.participants as any[]).find(p => p._id.toString() !== req.user.id);
        if (other && other.name.toLowerCase().includes(q.toLowerCase())) return true;
        return false;
    });

    res.status(200).json(new ApiResponse(200, matchedChats.map(c => {
        const other = (c.participants as any[]).find(p => p._id.toString() !== req.user.id);
        return {
            id: c._id,
            partnerId: other?._id,
            name: other?.name,
            avatar: other?.avatar
        };
    }), 'Chats searched'));
});

export const getArchivedChats = asyncHandler(async (req: Request, res: Response) => {
    const archived = await ArchivedChat.find({ userId: req.user.id, archived: true }).populate({
        path: 'chatId',
        populate: { path: 'participants', select: 'name avatar' }
    });
    
    const formatted = archived.map(a => {
        const c: any = a.chatId;
        const other = c.participants.find((p: any) => p._id.toString() !== req.user.id);
        return {
            id: c._id,
            partnerId: other?._id,
            name: other?.name,
            avatar: other?.avatar
        };
    });

    res.status(200).json(new ApiResponse(200, formatted, 'Archived chats fetched'));
});

export const unarchiveChat = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    await ArchivedChat.findOneAndUpdate({ userId: req.user.id, chatId: id }, { archived: false });
    res.status(200).json(new ApiResponse(200, null, 'Chat unarchived'));
});

export const getMutedChats = asyncHandler(async (req: Request, res: Response) => {
    const muted = await MutedChat.find({ userId: req.user.id, muteUntil: { $gt: new Date() } }).populate({
        path: 'chatId',
        populate: { path: 'participants', select: 'name avatar' }
    });

    const formatted = muted.map(m => {
        const c: any = m.chatId;
        const other = c.participants.find((p: any) => p._id.toString() !== req.user.id);
        return {
            id: c._id,
            partnerId: other?._id,
            name: other?.name,
            avatar: other?.avatar,
            muteUntil: m.muteUntil
        };
    });

    res.status(200).json(new ApiResponse(200, formatted, 'Muted chats fetched'));
});

export const unmuteChat = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    await MutedChat.findOneAndDelete({ userId: req.user.id, chatId: id });
    res.status(200).json(new ApiResponse(200, null, 'Chat unmuted'));
});

export const getBlockedUsers = asyncHandler(async (req: Request, res: Response) => {
    const blocks = await Block.find({ blockerId: req.user.id }).populate('blockedUserId', 'name avatar');
    const formatted = blocks.map(b => ({
        blockedUserId: (b.blockedUserId as any)._id,
        name: (b.blockedUserId as any).name,
        profileImage: (b.blockedUserId as any).avatar,
        blockedAt: b.createdAt
    }));
    res.status(200).json(new ApiResponse(200, formatted, 'Blocked users fetched'));
});

export const unblockUser = asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.params;
    await Block.findOneAndDelete({ blockerId: req.user.id, blockedUserId: userId });
    // Emit user_unblocked event would be done via socket in a real scenario
    res.status(200).json(new ApiResponse(200, null, 'User unblocked'));
});

export const getMessageRequests = asyncHandler(async (req: Request, res: Response) => {
    const requests = await MessageRequest.find({ receiverId: req.user.id, status: 'pending' }).populate('requesterId', 'name avatar');
    res.status(200).json(new ApiResponse(200, requests, 'Message requests fetched'));
});

export const acceptMessageRequest = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const request = await MessageRequest.findOneAndUpdate(
        { _id: id, receiverId: req.user.id },
        { status: 'accepted' },
        { new: true }
    );
    if (!request) throw new ApiError(404, 'Message request not found');
    res.status(200).json(new ApiResponse(200, null, 'Request accepted'));
});

export const rejectMessageRequest = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const request = await MessageRequest.findOneAndUpdate(
        { _id: id, receiverId: req.user.id },
        { status: 'rejected' },
        { new: true }
    );
    if (!request) throw new ApiError(404, 'Message request not found');
    res.status(200).json(new ApiResponse(200, null, 'Request rejected'));
});

export const getUserSettings = asyncHandler(async (req: Request, res: Response) => {
    let settings = await UserSettings.findOne({ userId: req.user.id });
    if (!settings) {
        settings = await UserSettings.create({ userId: req.user.id });
    }
    res.status(200).json(new ApiResponse(200, settings, 'Settings fetched'));
});

export const updateUserSettings = asyncHandler(async (req: Request, res: Response) => {
    const {
        notificationsEnabled, soundEnabled, vibrationEnabled, previewEnabled,
        privacyOnlineStatus, privacyLastSeen, privacyMessageMe, privacyAddGroups,
        readReceipts, typingIndicators
    } = req.body;
    const update: Record<string, any> = {};
    if (notificationsEnabled !== undefined) update.notificationsEnabled = notificationsEnabled;
    if (soundEnabled !== undefined) update.soundEnabled = soundEnabled;
    if (vibrationEnabled !== undefined) update.vibrationEnabled = vibrationEnabled;
    if (previewEnabled !== undefined) update.previewEnabled = previewEnabled;
    if (privacyOnlineStatus !== undefined) update.privacyOnlineStatus = privacyOnlineStatus;
    if (privacyLastSeen !== undefined) update.privacyLastSeen = privacyLastSeen;
    if (privacyMessageMe !== undefined) update.privacyMessageMe = privacyMessageMe;
    if (privacyAddGroups !== undefined) update.privacyAddGroups = privacyAddGroups;
    if (readReceipts !== undefined) update.readReceipts = readReceipts;
    if (typingIndicators !== undefined) update.typingIndicators = typingIndicators;

    const settings = await UserSettings.findOneAndUpdate({ userId: req.user.id }, update, { new: true, upsert: true });
    res.status(200).json(new ApiResponse(200, settings, 'Settings updated'));
});
