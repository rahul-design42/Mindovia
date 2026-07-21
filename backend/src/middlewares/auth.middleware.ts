import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import ApiError from '../utils/ApiError';
import asyncHandler from '../utils/asyncHandler';
import User from '../models/User';

interface JwtPayload {
    userId?: string;
    id?: string;
    role?: string;
}

declare global {
    namespace Express {
        interface Request {
            user?: any;
        }
    }
}

export const authenticate = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
    let token;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
        throw new ApiError(401, 'Not authorized, no token provided');
    }

    try {
        const decoded = jwt.verify(token, config.JWT_SECRET) as JwtPayload;
        const userId = decoded.userId || decoded.id;
        const user = await User.findById(userId).select('-password');
        
        if (!user) {
            throw new ApiError(401, 'Not authorized, user not found');
        }

        req.user = user;
        next();
    } catch (error) {
        throw new ApiError(401, 'Not authorized, token failed');
    }
});

export const authorizeRoles = (...roles: string[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        if (!req.user || !roles.includes(req.user.globalRole)) {
            return next(new ApiError(403, `User role '${req.user?.globalRole}' is not authorized to access this route`));
        }
        next();
    };
};
