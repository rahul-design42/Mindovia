import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Chat from '../models/Chat';
import Message from '../models/Message';
import Group from '../models/Group';
import GroupMessage from '../models/GroupMessage';
import User from '../models/User';

dotenv.config();

const MESSAGES = [
    "Hey, how is your preparation going?",
    "Did you complete the mock test today?",
    "I'm struggling with the Quants section.",
    "Can someone share notes for Ancient History?",
    "The new current affairs compilation is really good.",
    "When is the next live class?",
    "I got 120 in the last mock, aiming for 140+.",
    "Are PYQs enough for this topic?",
    "Does anyone have the syllabus PDF?",
    "Good luck with your revision today!",
    "I think the cut-off will be higher this year.",
    "Let's solve some doubts tonight."
];

const GROUPS_DATA = [
    { name: "UPSC 2027 Aspirants", desc: "Dedicated preparation for UPSC Civil Services 2027.", focus: "UPSC", year: "2027", privacy: "Public" },
    { name: "SSC CGL Tier 2 Discussion", desc: "Advanced practice for SSC CGL Mains.", focus: "SSC CGL", year: "2026", privacy: "Public" },
    { name: "CAT 2026 Prep", desc: "Quant, DILR, and VARC daily practice.", focus: "CAT", year: "2026", privacy: "Private" },
    { name: "GATE CSE Study Circle", desc: "Computer Science GATE prep.", focus: "GATE", year: "2026", privacy: "Public" }
];

const randomItems = (arr: any[], count: number) => {
    const shuffled = [...arr].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, count);
};

const randomMessage = () => MESSAGES[Math.floor(Math.random() * MESSAGES.length)];

async function seed() {
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/mindovia');
        console.log('Connected to DB');

        console.log('Clearing old chat data...');
        await Chat.deleteMany({});
        await Message.deleteMany({});
        await Group.deleteMany({});
        await GroupMessage.deleteMany({});

        const users = await User.find();
        if (users.length < 2) {
            console.log('Not enough users to seed chats.');
            process.exit(0);
        }

        console.log(`Found ${users.length} users.`);

        // 1. Seed Personal Chats
        console.log('Seeding personal chats...');
        for (let i = 0; i < Math.min(users.length, 10); i++) {
            // Pick a random user to chat with
            const partnerIndex = (i + 1) % users.length;
            const u1 = users[i];
            const u2 = users[partnerIndex];

            const chat = await Chat.create({
                participants: [u1._id, u2._id],
                unreadCount: { [u1._id.toString()]: 0, [u2._id.toString()]: 0 }
            });

            const numMessages = Math.floor(Math.random() * 4) + 5; // 5 to 8 messages
            let lastMessageTime = new Date(Date.now() - 1000 * 60 * 60 * 24 * 7); // Start a week ago
            let lastMsgText = '';

            for (let m = 0; m < numMessages; m++) {
                const sender = Math.random() > 0.5 ? u1 : u2;
                const receiver = sender._id.equals(u1._id) ? u2 : u1;
                const text = randomMessage();
                
                lastMessageTime = new Date(lastMessageTime.getTime() + 1000 * 60 * 60 * (Math.random() * 5)); // Add hours

                await Message.create({
                    conversationId: chat._id,
                    senderId: sender._id,
                    receiverId: receiver._id,
                    text,
                    timestamp: lastMessageTime,
                    delivered: true,
                    seen: Math.random() > 0.3
                });
                lastMsgText = text;
            }

            chat.lastMessage = lastMsgText;
            chat.lastMessageTime = lastMessageTime;
            await chat.save();
        }

        // 2. Seed Groups
        console.log('Seeding groups...');
        for (const gData of GROUPS_DATA) {
            const numMembers = Math.floor(Math.random() * 10) + 5; // 5 to 14 members
            const members = randomItems(users, numMembers).map(u => u._id);
            const owner = members[0];

            const group = await Group.create({
                name: gData.name,
                description: gData.desc,
                privacy: gData.privacy,
                examFocus: gData.focus,
                targetYear: gData.year,
                owner,
                admins: [owner],
                members,
                inviteCode: Math.random().toString(36).substring(2, 8).toUpperCase()
            });

            await GroupMessage.create({
                groupId: group._id,
                senderId: owner,
                text: `Group created by Owner.`,
                seenBy: members,
                isSystemMessage: true
            });

            const numMessages = Math.floor(Math.random() * 10) + 10; // 10 to 19 messages
            let lastMessageTime = new Date(Date.now() - 1000 * 60 * 60 * 24 * 3);

            for (let m = 0; m < numMessages; m++) {
                const sender = members[Math.floor(Math.random() * members.length)];
                const text = randomMessage();
                lastMessageTime = new Date(lastMessageTime.getTime() + 1000 * 60 * 30 * (Math.random() * 5));

                await GroupMessage.create({
                    groupId: group._id,
                    senderId: sender,
                    text,
                    timestamp: lastMessageTime,
                    seenBy: members.slice(0, 3)
                });
            }

            group.updatedAt = lastMessageTime;
            await group.save();
        }

        console.log('Seeding completed successfully!');
        process.exit(0);

    } catch (error) {
        console.error('Error seeding data:', error);
        process.exit(1);
    }
}

seed();
