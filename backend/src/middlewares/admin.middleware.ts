import { Request, Response, NextFunction } from 'express';
import ApiError from '../utils/ApiError';

export const authorizeAdmin = (req: Request, res: Response, next: NextFunction) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        throw new ApiError(403, 'Not authorized as an admin');
    }
};
