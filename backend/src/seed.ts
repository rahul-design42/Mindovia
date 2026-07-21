import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import Test from './models/Test';
import Group from './models/Group';
import Chat from './models/Chat';
import Attempt from './models/Attempt';
import User from './models/User';
import Message from './models/Message';
import { encryptText } from './utils/encryption';

dotenv.config({ path: path.join(__dirname, '../.env') });
const MONGODB_URI = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mindovia';

const generatePublicId = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    const bytes = crypto.randomBytes(16);
    for (let i = 0; i < 16; i++) {
        result += chars[bytes[i] % chars.length];
    }
    return '#' + result;
};

const runSeed = async () => {
    if (process.env.ENABLE_SEED_DATA !== 'true') {
        console.log('Seed data disabled in production. Starting clean DB...');
        await mongoose.connect(MONGODB_URI);
        // Clear collections anyway in production if requested, but normally we just exit
        // await mongoose.connection.dropDatabase();
        process.exit(0);
    }

    try {
        await mongoose.connect(MONGODB_URI);
        console.log('ENABLE_SEED_DATA is true. Dropping existing collections...');
        
        await User.deleteMany();
        await Test.deleteMany();
        await Group.deleteMany();
        await Chat.deleteMany();
        await Attempt.deleteMany();
        await Message.deleteMany();

        console.log('Seeding Users (100)...');
        const defaultPassword = await bcrypt.hash('password123', 10);
        
        const usersToCreate = [];
        const baseNames = [
            'Rahul', 'Priya', 'Ankit', 'Neha', 'Rohit', 'Vikram', 'Sneha', 'Amit', 'Karan', 'Pooja',
            'Aditya', 'Simran', 'Rajeev', 'Meera', 'Tarun', 'Sanjay', 'Geeta', 'Nitin', 'Divya', 'Varun'
        ];
        const lastNames = ['Sharma', 'Singh', 'Verma', 'Gupta', 'Kumar', 'Patel', 'Desai', 'Reddy'];

        for (let i = 0; i < 100; i++) {
            const firstName = baseNames[i % baseNames.length];
            const lastName = lastNames[i % lastNames.length];
            usersToCreate.push({
                name: `${firstName} ${lastName} ${i}`,
                email: `user${i}@mindovia.com`,
                password: defaultPassword,
                publicId: generatePublicId(),
                streak: Math.floor(Math.random() * 30),
                rank: Math.floor(Math.random() * 5000) + 1,
                preferences: { exam: 'UPSC CSE' }
            });
        }
        
        const users = await User.insertMany(usersToCreate);
        console.log(`Created ${users.length} users.`);

        console.log('Seeding Tests...');
        const testsToCreate = [];
        for (let i = 0; i < 10; i++) testsToCreate.push({ title: `Full Length Mock ${i+1}`, year: 2024, subject: 'GS', questionCount: 100, duration: 120, difficulty: 'Hard' });
        for (let i = 0; i < 10; i++) testsToCreate.push({ title: `Sectional Polity ${i+1}`, year: 2023, subject: 'Polity', questionCount: 50, duration: 60, difficulty: 'Medium' });
        for (let i = 0; i < 5; i++) testsToCreate.push({ title: `CSAT Practice ${i+1}`, year: 2024, subject: 'CSAT', questionCount: 80, duration: 120, difficulty: 'Medium' });
        for (let i = 0; i < 5; i++) testsToCreate.push({ title: `UPSC PYQ 201${9+i}`, year: 2019+i, subject: 'GS', questionCount: 100, duration: 120, difficulty: 'Hard' });
        const tests = await Test.insertMany(testsToCreate);
        console.log(`Created ${tests.length} tests.`);

        console.log('Seeding Attempts & Analytics...');
        const attemptsToCreate = [];
        for (const user of users) {
            const attemptsCount = Math.floor(Math.random() * 15); // 0 to 14 attempts
            for (let i = 0; i < attemptsCount; i++) {
                const randomTest = tests[Math.floor(Math.random() * tests.length)];
                attemptsToCreate.push({
                    user: user._id,
                    test: randomTest._id,
                    score: Math.floor(Math.random() * 100) + 20,
                    accuracy: Math.floor(Math.random() * 40) + 50,
                    timeSpent: Math.floor(Math.random() * 100) + 20,
                    status: 'completed'
                });
            }
        }
        await Attempt.insertMany(attemptsToCreate);

        console.log('Seeding 200 Conversations & 5000+ Encrypted Messages...');
        const chatsToCreate = [];
        // Create 200 conversations
        for (let i = 0; i < 200; i++) {
            // Pick two random different users
            const userA = users[Math.floor(Math.random() * users.length)];
            let userB = users[Math.floor(Math.random() * users.length)];
            while (userA._id.toString() === userB._id.toString()) {
                userB = users[Math.floor(Math.random() * users.length)];
            }
            chatsToCreate.push({
                participants: [userA._id, userB._id],
                lastMessage: 'Encrypted Message',
                unreadCount: Math.floor(Math.random() * 5)
            });
        }
        const chats = await Chat.insertMany(chatsToCreate);

        const messagesToCreate = [];
        // Seed 25 messages per chat (200 * 25 = 5000 messages)
        for (const chat of chats) {
            for (let j = 0; j < 25; j++) {
                const isSender = j % 2 === 0;
                const senderId = isSender ? chat.participants[0] : chat.participants[1];
                const rawMessage = `This is a secure message ${j + 1} in conversation ${chat._id}`;
                
                const encryptedData = encryptText(rawMessage);
                
                messagesToCreate.push({
                    chat: chat._id,
                    sender: senderId,
                    encryptedMessage: encryptedData.encryptedMessage,
                    iv: encryptedData.iv,
                    authTag: encryptedData.authTag,
                    status: 'read'
                });
            }
        }
        // Insert in batches of 1000 to prevent memory issues
        for (let i = 0; i < messagesToCreate.length; i += 1000) {
            await Message.insertMany(messagesToCreate.slice(i, i + 1000));
        }
        console.log(`Created ${chats.length} conversations and ${messagesToCreate.length} messages.`);

        console.log('Seeding 20 Groups...');
        const groupNames = [
            'UPSC 2027 Aspirants', 'UPSC 2026 Discussion', 'History Optional',
            'Polity Daily Practice', 'CSAT Warriors', 'Current Affairs Discussion',
            'Geography Mains', 'Economics Prelims', 'Ethics & Integrity', 'Essay Practice',
            'Interview Prep 2024', 'NCERT Reading Room', 'Daily Answer Writing', 'Prelims Test Series',
            'Sociology Optional', 'PSIR Scholars', 'Public Administration', 'Agriculture Optional',
            'Daily News Analysis', 'Motivational Quotes'
        ];
        
        const groupsToCreate = groupNames.map(name => ({
            name,
            description: `Official group for ${name}. Let's crack it together!`,
            membersCount: Math.floor(Math.random() * 5000) + 100,
            type: 'Public',
            category: 'Study'
        }));
        await Group.insertMany(groupsToCreate);

        console.log('Database successfully seeded with highly realistic, secure development data!');
        process.exit(0);
    } catch (error) {
        console.error('Error seeding data:', error);
        process.exit(1);
    }
};

runSeed();
