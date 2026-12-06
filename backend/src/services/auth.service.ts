import bcrypt from 'bcrypt';
import crypto from 'crypto';
import mongoose from 'mongoose';
import User from '../models/User';
import Institution from '../models/Institution';
import ApiError from '../utils/ApiError';
import { generateToken } from '../utils/jwt';

// Escapes regex metacharacters so user-supplied login identifiers can never be
// interpreted as a regex pattern (prevents ReDoS and regex-based user enumeration).
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const registerUser = async (data: any) => {
    const { 
      displayName, username, email, password, avatar, role, createIndependentWorkspace,
      institutionName, joinCode, studentJoinCode,
      institutionType, description, logo, banner, officialEmail, officialPhone, website, 
      country, state, city, address, postalCode,
      targetExamination, currentStage, targetYear, attemptNumber, secondaryExam 
    } = data;
    
    // Check if email or username already exists
    const userExists = await User.findOne({ $or: [{ email }, { username }] });
    if (userExists) {
        if (userExists.email === email) throw new ApiError(409, 'User with this email already exists');
        if (userExists.username === username) throw new ApiError(409, 'Username is already taken');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    
    let globalRole = 'Student';
    if (role === 'Teacher') globalRole = 'Teacher';
    if (role === 'Institution Admin') globalRole = 'Institution Admin';

    const user = await User.create({ 
        displayName, 
        username,
        email, 
        password: hashedPassword, 
        avatar, 
        globalRole,
        targetExamination,
        currentStage,
        targetYear,
        attemptNumber,
        secondaryExam
    });

    if (globalRole === 'Teacher' && createIndependentWorkspace) {
      // Import InstitutionService inside to avoid circular deps if they exist, or just use it directly
      const { InstitutionService } = require('./institution.service');
      const slug = `${username}-workspace`;
      await InstitutionService.createInstitution(user._id.toString(), {
        name: `${displayName}'s Workspace`,
        slug,
        institutionType: 'Independent Teacher',
        description: 'Independent Teacher Workspace'
      });
    }

    if (globalRole === 'Institution Admin' && institutionName) {
      const { InstitutionService } = require('./institution.service');
      const slug = institutionName.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Math.random().toString(36).substring(2, 6);
      await InstitutionService.createInstitution(user._id.toString(), {
        name: institutionName,
        slug,
        institutionType: institutionType || 'Academy',
        description: description || '',
        logo: logo || '',
        banner: banner || '',
        email: officialEmail || '',
        phone: officialPhone || '',
        website: website || '',
        country: country || '',
        state: state || '',
        city: city || '',
        address: address || '',
        postalCode: postalCode || ''
      });
    }



    const createdUser = await User.findById(user._id).select('-password');
    return { user: createdUser as any, token: generateToken(user._id as any, user.globalRole) };
};

export const loginUser = async (data: any) => {
    const { email, identifier, password } = data;
    const loginId = (identifier || email)?.trim();
    if (!loginId) throw new ApiError(400, 'Email or username is required');
    const escapedLoginId = escapeRegex(loginId);
    const user = await User.findOne({
        $or: [
            { email: { $regex: new RegExp(`^${escapedLoginId}$`, 'i') } },
            { username: { $regex: new RegExp(`^${escapedLoginId}$`, 'i') } }
        ]
    });
    if (!user || !user.password) throw new ApiError(401, 'Invalid email, username or password');

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) throw new ApiError(401, 'Invalid email, username or password');

    if (user.deletionStatus === 'Deleted') {
        throw new ApiError(401, 'This account has been permanently deleted.');
    }

    const userWithoutPassword = await User.findById(user._id).select('-password');
    return { user: userWithoutPassword as any, token: generateToken(user._id as any, user.globalRole) };
};
