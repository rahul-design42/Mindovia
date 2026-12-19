import { Server } from 'socket.io';
import { Server as HttpServer } from 'http';
import mongoose from 'mongoose';
import Message from './models/Message';
import Chat from './models/Chat';
import User from './models/User';
import InstitutionMember from './models/InstitutionMember';
import { encryptText } from './utils/encryption';
import { userFromToken } from './services/auth.service';

let ioInstance: Server;

export const initializeSocket = (httpServer: HttpServer) => {
    const allowedOrigins = process.env.CORS_ORIGIN?.split(',').map(o => o.trim());
    ioInstance = new Server(httpServer, {
        cors: {
            origin: allowedOrigins && allowedOrigins.length > 0 ? allowedOrigins : '*',
            methods: ['GET', 'POST']
        }
    });

    const io = ioInstance;

    // Socket Authentication Middleware
    io.use(async (socket, next) => {
        try {
            const found = await userFromToken(String(socket.handshake.auth.token || ''));
            if (!found || found.user.deletionStatus !== 'Active') return next(new Error('Authentication error'));
            (socket as any).user = { userId: found.user.id };
            next();
        } catch (error) {
            next(new Error('Authentication error'));
        }
    });

    io.on('connection', async (socket) => {
        const userId = (socket as any).user.userId;
        console.log(`User connected: ${userId}`);
        
        await User.findByIdAndUpdate(userId, { isOnline: true });
        io.emit('user_online', { userId });

        // Join a personal room to receive direct messages
        socket.join(userId);

        // Join specific chat/group rooms — only if the socket's user is actually a
        // participant. Without this check any authenticated socket could join an
        // arbitrary chatId and read/inject messages into a conversation it has no
        // part in.
        socket.on('joinChat', async (chatId) => {
            try {
                if (typeof chatId !== 'string') return;
                const chat = await Chat.findOne({ _id: chatId, participants: userId });
                if (!chat) return;
                socket.join(chatId);
            } catch (error) {
                console.error('joinChat authorization error:', error);
            }
        });

        // Join generic rooms (e.g. institution-wide announcement broadcasts) — only
        // if the socket's user is actually a member of that institution.
        socket.on('join_room', async (roomId) => {
            try {
                if (typeof roomId !== 'string') return;
                const member = await InstitutionMember.findOne({ institutionId: roomId, userId, status: 'Active' });
                if (!member) return;
                socket.join(roomId);
            } catch (error) {
                console.error('join_room authorization error:', error);
            }
        });

        // Handle sending encrypted messages (Broadcasting only, DB persistence handled via REST API)
        socket.on('sendMessage', async (data) => {
            const { chatId, receiverId, rawMessage, fileData } = data;

            try {
                if (typeof chatId !== 'string') return;
                const chat = await Chat.findOne({ _id: chatId, participants: userId });
                if (!chat) return; // Not a participant of this chat — refuse to broadcast.

                let encryptedData = { encryptedMessage: 'File attachment', iv: '', authTag: '' };
                if (rawMessage) {
                    encryptedData = encryptText(rawMessage);
                }

                // Emit to chat room directly so all participants receive it real-time
                io.to(chatId).emit('message_received', {
                    chatId,
                    senderId: userId,
                    encryptedData: encryptedData, 
                    fileData,
                    timestamp: new Date()
                });

            } catch (error) {
                console.error('Socket message error:', error);
            }
        });

        // Everything below is relayed only inside a chat the sender belongs to.
        const inChat = async (chatId: unknown) =>
            typeof chatId === 'string' && mongoose.isValidObjectId(chatId)
                ? Chat.findOne({ _id: chatId, participants: userId }).select('participants')
                : null;
        const relay = (event: string, toOthers: boolean) =>
            socket.on(event, async (data: any) => {
                try {
                    const chat = await inChat(data?.chatId);
                    if (!chat) return;
                    const payload = { ...data, senderId: userId };
                    if (!toOthers) return void io.to(String(data.chatId)).emit(event, payload);
                    for (const p of chat.participants as any[]) if (String(p) !== userId) io.to(String(p)).emit(event, payload);
                } catch (error) {
                    console.error(`${event} error:`, error);
                }
            });
        relay('typing_start', true);
        relay('typing_stop', true);
        relay('message_deleted', false);

        // These only concern the person's own other devices.
        for (const event of ['chat_deleted', 'chat_archived', 'chat_unarchived']) {
            socket.on(event, (data: any) => io.to(userId).emit(event, { ...data, userId }));
        }
        socket.on('user_blocked', (d: any) => typeof d?.blockedUserId === 'string' && io.to(d.blockedUserId).emit('user_blocked', { blockedUserId: d.blockedUserId, userId }));
        socket.on('user_unblocked', (d: any) => typeof d?.unblockedUserId === 'string' && io.to(d.unblockedUserId).emit('user_unblocked', { unblockedUserId: d.unblockedUserId, userId }));

        // Read receipts: only for messages other people sent in this chat.
        const receipt = (event: string, field: 'deliveredAt' | 'seenAt') =>
            socket.on(event, async (data: any) => {
                try {
                    const { messageIds, chatId } = data || {};
                    const chat = await inChat(chatId);
                    if (!chat || !Array.isArray(messageIds)) return;
                    const ids = messageIds.filter((id) => mongoose.isValidObjectId(id)).slice(0, 200);
                    await Message.updateMany({ _id: { $in: ids }, conversationId: chatId, senderId: { $ne: userId }, [field]: null }, { [field]: new Date() });
                    for (const p of chat.participants as any[]) if (String(p) !== userId) io.to(String(p)).emit(event, { chatId, messageIds: ids });
                } catch (error) {
                    console.error(`${event} error:`, error);
                }
            });
        receipt('message_delivered', 'deliveredAt');
        receipt('message_seen', 'seenAt');

        socket.on('disconnect', async () => {
            console.log(`User disconnected: ${userId}`);
            const lastSeen = new Date();
            await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen });
            io.emit('user_offline', { userId, lastSeen });
        });
    });

    return io;
};

export const getIO = () => {
    if (!ioInstance) {
        throw new Error('Socket.io not initialized');
    }
    return ioInstance;
};
