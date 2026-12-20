import { Server } from 'socket.io';
import { Server as HttpServer } from 'http';
import mongoose from 'mongoose';
import User from './models/User';
import { userFromToken } from './services/auth.service';

/*
 * The live connection to every open app.
 *
 * Each signed-in device joins one room, named after its user. The server pushes everything through that room:
 * new messages, receipts, typing, changes to a chat, notifications. Nothing is saved over the socket; saving goes
 * through the API, which then calls `emitTo`. The only things a device sends here are "typing" and "delivered".
 *
 * Events sent to devices:
 *   chat:message       { conversationId, message }
 *   chat:update        { conversationId, message }            a message was edited or deleted
 *   chat:receipt       { conversationId, userId, deliveredSeq, readSeq }
 *   chat:typing        { conversationId, userId, name, on }
 *   chat:conversation  { conversationId }                      something else about the chat changed: load it again
 *   presence           { userId, online, lastSeen }
 *   notification       { notification, unread }
 */

let ioInstance: Server | undefined;
/** How many devices each person has connected. */
const online = new Map<string, number>();

export const isOnline = (userId: unknown) => online.has(String(userId));

/** Sends an event to every device of these people. Does nothing where no socket server runs (tests, scripts). */
export const emitTo = (userIds: unknown[], event: string, payload: unknown) => {
    if (!ioInstance) return;
    const rooms = [...new Set(userIds.map(String))];
    if (rooms.length) ioInstance.to(rooms).emit(event, payload);
};

/** What the chat service gives the socket, so this file does not depend on it. */
type ChatHooks = {
    /** The people a person's coming and going is shown to. */
    audience: (userId: string) => Promise<string[]>;
    typing: (userId: string, conversationId: string, on: boolean) => Promise<void>;
    delivered: (userId: string, conversationId: string, seq: number) => Promise<void>;
    /** Everything waiting for the person counts as delivered once a device of theirs is connected. */
    deliveredAll: (userId: string) => Promise<void>;
};
let hooks: ChatHooks | undefined;
export const setChatHooks = (h: ChatHooks) => {
    hooks = h;
};

export const initializeSocket = (httpServer: HttpServer) => {
    const allowedOrigins = process.env.CORS_ORIGIN?.split(',').map((o) => o.trim());
    const io = new Server(httpServer, {
        cors: { origin: allowedOrigins && allowedOrigins.length > 0 ? allowedOrigins : '*', methods: ['GET', 'POST'] }
    });
    ioInstance = io;

    io.use(async (socket, next) => {
        try {
            const found = await userFromToken(String(socket.handshake.auth.token || ''));
            if (!found || found.user.deletionStatus !== 'Active') return next(new Error('Authentication error'));
            socket.data.userId = String(found.user.id);
            next();
        } catch {
            next(new Error('Authentication error'));
        }
    });

    io.on('connection', (socket) => {
        const userId: string = socket.data.userId;
        socket.join(userId);
        const quietly = (work: () => Promise<unknown>) => work().catch((e) => console.error('socket:', e?.message ?? e));

        const first = !online.has(userId);
        online.set(userId, (online.get(userId) ?? 0) + 1);
        // Not waited for: what the device sends must find its listeners (below) already in place.
        if (first) {
            void quietly(async () => {
                await User.updateOne({ _id: userId }, { isOnline: true });
                emitTo((await hooks?.audience(userId)) ?? [], 'presence', { userId, online: true, lastSeen: null });
            });
        }
        void quietly(async () => hooks?.deliveredAll(userId));

        socket.on('typing', (data: any) => {
            if (!mongoose.isValidObjectId(data?.conversationId)) return;
            void quietly(async () => hooks?.typing(userId, String(data.conversationId), data.on === true));
        });
        socket.on('delivered', (data: any) => {
            if (!mongoose.isValidObjectId(data?.conversationId) || !Number.isInteger(data?.seq)) return;
            void quietly(async () => hooks?.delivered(userId, String(data.conversationId), data.seq));
        });

        socket.on('disconnect', () => {
            const left = (online.get(userId) ?? 1) - 1;
            if (left > 0) return void online.set(userId, left);
            online.delete(userId);
            const lastSeen = new Date();
            void quietly(async () => {
                await User.updateOne({ _id: userId }, { isOnline: false, lastSeen });
                emitTo((await hooks?.audience(userId)) ?? [], 'presence', { userId, online: false, lastSeen });
            });
        });
    });
    return io;
};

/** For the few older places that still send their own events. */
/** Ends every live connection of a person: on suspension, or when an admin signs them out. */
export const kick = (userId: unknown) => {
    ioInstance?.in(String(userId)).disconnectSockets(true);
};

export const getIO = () => {
    if (!ioInstance) throw new Error('Socket.io not initialized');
    return ioInstance;
};
