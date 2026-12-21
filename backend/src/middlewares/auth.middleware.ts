import { Request, Response, NextFunction } from 'express';
import ApiError from '../utils/ApiError';
import asyncHandler from '../utils/asyncHandler';
import { userFromToken } from '../services/auth.service';
import { lookAround } from '../utils/viewer';

declare global {
    namespace Express {
        interface Request {
            user?: any;
            sessionId?: string;
        }
    }
}

// While an account waits for deletion it can only be looked at, restored or signed out.
const PENDING_DELETION_PATHS = ['/api/account', '/api/auth/logout', '/api/users/profile'];

export const authenticate = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    const found = scheme === 'Bearer' && token ? await userFromToken(token) : null;
    if (!found) throw new ApiError(401, 'Please sign in again.');

    if (found.user.deletionStatus === 'Pending Deletion') {
        const path = req.originalUrl.split('?')[0];
        const allowed = PENDING_DELETION_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
        if (!allowed) throw new ApiError(403, 'This account is waiting to be deleted. Restore it to continue.');
    }

    req.user = found.user;
    req.sessionId = found.sessionId;
    if (req.method !== 'GET' || found.user.globalRole !== 'Platform Admin') return next();
    lookAround(String(found.user.id), (look) => {
        // Tells the app to show the page without its buttons.
        const json = res.json.bind(res);
        res.json = (body: any) => json(look.used && body && typeof body === 'object' ? { ...body, viewing: true } : body);
        next();
    });
});

export const authorizeRoles = (...roles: string[]) => {
    return (req: Request, res: Response, next: NextFunction) => {
        if (!req.user || !roles.includes(req.user.globalRole)) {
            return next(new ApiError(403, `User role '${req.user?.globalRole}' is not authorized to access this route`));
        }
        next();
    };
};
