import { Request, Response, NextFunction } from 'express';
import ApiError from '../utils/ApiError';

// NOTE: The User model only has `globalRole` (enum: 'User' | 'Student' | 'Teacher' |
// 'Institution Admin' | 'Platform Admin') — there is no separate `role` field and no
// distinct "moderator" role. Platform Admin is the only platform-wide privileged role.
export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user || user.globalRole !== 'Platform Admin') {
        return next(new ApiError(403, 'Forbidden: Admin access required'));
    }
    next();
};

export const requireModerator = (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user || user.globalRole !== 'Platform Admin') {
        return next(new ApiError(403, 'Forbidden: Moderator access required'));
    }
    next();
};
