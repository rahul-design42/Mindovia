import { Request, Response } from 'express';
import User from '../models/User';
import UserProgress from '../models/UserProgress';
import Attempt from '../models/Attempt';
import Test from '../models/Test';
import InstitutionMember from '../models/InstitutionMember';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import asyncHandler from '../utils/asyncHandler';

export const searchUsers = asyncHandler(async (req: Request, res: Response) => {
    const q = req.query.q as string;
    if (!q) return res.status(200).json(new ApiResponse(200, [], 'No query'));

    // Escape regex metacharacters — q comes straight from the client and was
    // previously interpolated into $regex unescaped (ReDoS / pattern injection risk).
    const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    const users = await User.find({
        $or: [
            { username: { $regex: escapedQ, $options: 'i' } },
            { displayName: { $regex: escapedQ, $options: 'i' } }
        ]
    })
        .select('displayName username avatar globalRole targetExamination')
        .limit(20);

    res.status(200).json(new ApiResponse(200, users, 'Users fetched'));
});

export const getInstitutionUsers = asyncHandler(async (req: Request, res: Response) => {
    const institutionId = req.query.institutionId as string;
    const role = req.query.role as string;

    if (!institutionId) throw new ApiError(400, 'institutionId is required');

    // Institution membership (and each member's role within that institution) is
    // tracked on InstitutionMember, not on User — User has no institutionId/role
    // fields, so filtering User.find() directly by them always matched nothing.
    const memberFilter: any = { institutionId, status: 'Active' };
    if (role) memberFilter.role = role;

    const members = await InstitutionMember.find(memberFilter)
        .populate('userId', 'displayName username avatar globalRole email');

    const users = members.map((m: any) => ({ ...m.userId.toObject(), institutionRole: m.role }));
    res.status(200).json(new ApiResponse(200, users, 'Institution users fetched'));
});

export const checkUsername = asyncHandler(async (req: Request, res: Response) => {
    const username = req.query.username as string;
    if (!username) throw new ApiError(400, 'Username query parameter is required');
    
    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
        return res.status(200).json(new ApiResponse(200, { available: false }, 'Invalid username format'));
    }

    const user = await User.findOne({ username });
    if (user) {
        return res.status(200).json(new ApiResponse(200, { available: false }, 'Username already taken'));
    }
    
    return res.status(200).json(new ApiResponse(200, { available: true }, 'Username available'));
});

export const getUserByUsername = asyncHandler(async (req: Request, res: Response) => {
    const { username } = req.params;
    if (!username) throw new ApiError(400, 'Username is required');

    const user = await User.findOne({ username }).select('displayName username avatar role institutionId targetExamination badges streak');
    if (!user) throw new ApiError(404, 'User not found');
    
    res.status(200).json(new ApiResponse(200, user, 'User profile fetched'));
});

export const getProfile = asyncHandler(async (req: Request, res: Response) => {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) throw new ApiError(404, 'User not found');
    res.status(200).json(new ApiResponse(200, user, 'Profile fetched successfully'));
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
    let updateData = { ...req.body };
    
    // Parse preferences if it was sent as a string (from FormData)
    if (typeof updateData.preferences === 'string') {
        try {
            updateData.preferences = JSON.parse(updateData.preferences);
        } catch (e) {
            // Ignore
        }
    }
    
    // Handle file uploads
    const files = req.files as { [fieldname: string]: Express.Multer.File[] };
    if (files?.['avatar']?.[0]?.path) {
        updateData.avatar = files['avatar'][0].path;
    }
    if (files?.['coverImage']?.[0]?.path) {
        updateData.preferences = {
            ...(updateData.preferences || {}),
            coverImage: files['coverImage'][0].path
        };
    }

    // Since we don't want to overwrite all preferences with a partial update if we use dot notation or similar, 
    // actually findByIdAndUpdate with a direct object will replace the `preferences` object if provided.
    // If we want a deep merge, we should fetch first.
    let user = await User.findById(req.user.id);
    if (!user) throw new ApiError(404, 'User not found');
    
    if (updateData.preferences) {
        updateData.preferences = { ...user.preferences, ...updateData.preferences };
    }

    user = (await User.findByIdAndUpdate(req.user.id, updateData, { new: true, runValidators: true }).select('-password')) as any;
    res.status(200).json(new ApiResponse(200, user, 'Profile updated successfully'));
});

export const deleteProfile = asyncHandler(async (req: Request, res: Response) => {
    const { password } = req.body;
    if (!password) throw new ApiError(400, 'Password is required to delete account');
    
    const user = await User.findById(req.user.id);
    if (!user) throw new ApiError(404, 'User not found');
    
    const bcrypt = require('bcrypt');
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) throw new ApiError(401, 'Incorrect password');
    
    await User.findByIdAndDelete(req.user.id);
    res.status(200).json(new ApiResponse(200, null, 'Account deleted successfully'));
});

export const updatePassword = asyncHandler(async (req: Request, res: Response) => {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) throw new ApiError(400, 'Old and new passwords are required');
    
    const user = await User.findById(req.user.id);
    if (!user) throw new ApiError(404, 'User not found');
    
    const bcrypt = require('bcrypt');
    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) throw new ApiError(401, 'Incorrect old password');
    
    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    
    res.status(200).json(new ApiResponse(200, null, 'Password updated successfully'));
});

export const getDashboard = asyncHandler(async (req: Request, res: Response) => {
    // 1. Fetch recent activity (attempts)
    const attempts = await Attempt.find({ user: req.user.id })
        .sort({ createdAt: -1 })
        .limit(3)
        .populate('test', 'title');
    
    // 2. Fetch upcoming exams
    const upcomingTests = await Test.find({ isLive: true, liveDate: { $gt: new Date() } })
        .sort({ liveDate: 1 })
        .limit(2);
    
    const formattedActivity = attempts.map(a => ({
        id: a._id,
        title: (a.test as any)?.title || 'Mock Test',
        score: a.score,
        date: a.createdAt
    }));

    const formattedUpcoming = upcomingTests.map(t => ({
        id: t._id,
        title: t.title,
        date: t.liveDate
    }));

    res.status(200).json(new ApiResponse(200, {
        recentActivity: formattedActivity,
        upcomingTests: formattedUpcoming
    }, 'Dashboard fetched'));
});

export const getStats = asyncHandler(async (req: Request, res: Response) => {
    const attempts = await Attempt.find({ user: req.user.id });
    
    const totalScore = attempts.reduce((acc, curr) => acc + curr.score, 0);
    const totalAccuracy = attempts.reduce((acc, curr) => acc + curr.accuracy, 0);
    const totalTime = attempts.reduce((acc, curr) => acc + curr.timeSpent, 0);

    const stats = {
        testsAttempted: attempts.length,
        averageScore: attempts.length ? Math.round(totalScore / attempts.length) : 0,
        accuracy: attempts.length ? Math.round(totalAccuracy / attempts.length) : 0,
        rank: null,
        studyHours: Math.round(totalTime / 60)
    };

    res.status(200).json(new ApiResponse(200, stats, 'Stats fetched'));
});

export const getProgress = asyncHandler(async (req: Request, res: Response) => {
    const progress = await UserProgress.findOne({ user: req.user.id });
    res.status(200).json(new ApiResponse(200, progress || { completedTopics: 0 }, 'Progress fetched'));
});

export const getBadges = asyncHandler(async (req: Request, res: Response) => {
    const user = await User.findById(req.user.id).populate('badges');
    res.status(200).json(new ApiResponse(200, user?.badges || [], 'Badges fetched'));
});

export const getStreak = asyncHandler(async (req: Request, res: Response) => {
    const user = await User.findById(req.user.id);
    res.status(200).json(new ApiResponse(200, { streak: user?.streak || 0 }, 'Streak fetched'));
});

// Admin Controllers
import ExamResult from '../modules/exam/models/ExamResult';
import ExamAttempt from '../modules/exam/models/ExamAttempt';

export const getAllUsersAdmin = asyncHandler(async (req: Request, res: Response) => {
    const users = await User.find({}).select('-password -__v').lean();
    
    // For each user, fetch their test attempts
    const usersWithStats = await Promise.all(users.map(async (user) => {
        const attempts = await ExamResult.find({ userId: user._id, published: true })
            .populate('examId', 'title')
            .select('totalScore correctCount incorrectCount skippedCount timeTakenSeconds createdAt')
            .lean();
        
        return {
            ...user,
            attempts
        };
    }));

    res.status(200).json(new ApiResponse(200, usersWithStats, 'All users fetched with stats'));
});

export const getAdminDashboardStats = asyncHandler(async (req: Request, res: Response) => {
    const mongoose = require('mongoose');
    const totalUsers = await User.countDocuments({});
    const totalExams = await mongoose.model('Exam').countDocuments({});
    const totalAttempts = await ExamAttempt.countDocuments({ submitted: true });
    const totalQuestions = await mongoose.model('Question').countDocuments({});
    
    res.status(200).json(new ApiResponse(200, {
        totalUsers,
        totalExams,
        totalAttempts,
        totalQuestions
    }, 'Admin dashboard stats fetched'));
});

export const getUserDetailsAdmin = asyncHandler(async (req: Request, res: Response) => {
    const user = await User.findById(req.params.id).select('-password -__v').lean();
    if (!user) throw new ApiError(404, 'User not found');
    
    const attempts = await ExamResult.find({ userId: user._id, published: true })
        .populate('examId', 'title')
        .select('totalScore correctCount incorrectCount skippedCount timeTakenSeconds createdAt')
        .sort({ createdAt: -1 })
        .lean();

    // Fetch contacts (people this user has chatted with)
    const mongoose = require('mongoose');
    const chats = await mongoose.model('Chat').find({ participants: user._id })
        .populate('participants', 'name email avatar')
        .lean();
    
    const contacts = chats.map((chat: any) => {
        return chat.participants.find((p: any) => p._id.toString() !== user._id.toString());
    }).filter((c: any) => c); // remove nulls
    
    res.status(200).json(new ApiResponse(200, { ...user, attempts, contacts }, 'User details fetched'));
});

export const updateUserRoleAdmin = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { role: globalRole, password } = req.body;

    if (!['User', 'Student', 'Teacher', 'Institution Admin', 'Platform Admin'].includes(globalRole)) {
        throw new ApiError(400, 'Invalid role provided');
    }

    if (!password) {
        throw new ApiError(400, 'Admin password is required to change roles');
    }

    // Verify the admin's password
    const adminUser = await User.findById(req.user.id);
    if (!adminUser) throw new ApiError(404, 'Admin not found');

    const bcrypt = require('bcrypt');
    const isMatch = await bcrypt.compare(password, adminUser.password);
    if (!isMatch) {
        throw new ApiError(401, 'Incorrect password');
    }

    const updatedUser = await User.findByIdAndUpdate(id, { globalRole }, { new: true, runValidators: true }).select('-password -__v');
    if (!updatedUser) throw new ApiError(404, 'User not found');

    res.status(200).json(new ApiResponse(200, updatedUser, 'User role updated successfully'));
});
