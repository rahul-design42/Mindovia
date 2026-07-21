import { Server } from 'socket.io';
import { Server as HttpServer } from 'http';
import jwt from 'jsonwebtoken';
import Message from './models/Message';
import Chat from './models/Chat';
import User from './models/User';
import { encryptText } from './utils/encryption';

let ioInstance: Server;

export const initializeSocket = (httpServer: HttpServer) => {
    ioInstance = new Server(httpServer, {
        cors: {
            origin: '*',
            methods: ['GET', 'POST']
        }
    });

    const io = ioInstance;

    // Socket Authentication Middleware
    io.use((socket, next) => {
        const token = socket.handshake.auth.token;
        if (!token) return next(new Error('Authentication error'));
        
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
            (socket as any).user = decoded;
            next();
        } catch (error) {
            next(new Error('Authentication error'));
        }
    });

    io.on('connection', async (socket) => {
        const userId = (socket as any).user.userId || (socket as any).user.id;
        console.log(`User connected: ${userId}`);
        
        await User.findByIdAndUpdate(userId, { isOnline: true });
        io.emit('user_online', { userId });

        // Join a personal room to receive direct messages
        socket.join(userId);

        // Join specific chat/group rooms
        socket.on('joinChat', (chatId) => {
            socket.join(chatId);
        });
        
        // Join generic rooms (e.g. for institutions, announcements)
        socket.on('join_room', (roomId) => {
            socket.join(roomId);
        });

        // Handle sending encrypted messages (Broadcasting only, DB persistence handled via REST API)
        socket.on('sendMessage', async (data) => {
            const { chatId, receiverId, rawMessage, fileData } = data;
            
            try {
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

        // Typing indicator
        socket.on('typing_start', ({ chatId, receiverId }) => {
            io.to(receiverId).emit('typing_start', { chatId, senderId: userId });
        });

        socket.on('typing_stop', ({ chatId, receiverId }) => {
            io.to(receiverId).emit('typing_stop', { chatId, senderId: userId });
        });

        // Other required events for relay
        socket.on('message_deleted', (data) => io.to(data.chatId).emit('message_deleted', data));
        socket.on('chat_deleted', (data) => io.to(data.userId).emit('chat_deleted', data));
        socket.on('chat_archived', (data) => io.to(data.userId).emit('chat_archived', data));
        socket.on('chat_unarchived', (data) => io.to(data.userId).emit('chat_unarchived', data));
        socket.on('user_blocked', (data) => io.to(data.blockedUserId).emit('user_blocked', data));
        socket.on('user_unblocked', (data) => io.to(data.unblockedUserId).emit('user_unblocked', data));

        // Read receipts
        socket.on('message_delivered', async ({ messageIds, chatId, senderId }) => {
            await Message.updateMany({ _id: { $in: messageIds }, deliveredAt: null }, { deliveredAt: new Date() });
            io.to(senderId).emit('message_delivered', { chatId, messageIds });
        });

        socket.on('message_seen', async ({ messageIds, chatId, senderId }) => {
            await Message.updateMany({ _id: { $in: messageIds }, seenAt: null }, { seenAt: new Date() });
            io.to(senderId).emit('message_seen', { chatId, messageIds });
        });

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
