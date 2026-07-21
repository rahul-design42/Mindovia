import { Request, Response, NextFunction } from 'express';
import ApiError from '../utils/ApiError';

export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user || user.role !== 'admin') {
        return next(new ApiError(403, 'Forbidden: Admin access required'));
    }
    next();
};

export const requireModerator = (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    if (!user || (user.role !== 'admin' && user.role !== 'moderator')) {
        return next(new ApiError(403, 'Forbidden: Moderator access required'));
    }
    next();
};
