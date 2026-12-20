import { Request, Response, NextFunction } from 'express';
import ApiError from '../utils/ApiError';
import { deleteImageByUrl } from '../utils/cloudinary';
import { Platform } from '../modules/admin/platform.service';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
    // A picture is stored before the route runs. When the route then refuses, nothing points to it, so remove it.
    const uploaded = [req.file, ...(Array.isArray(req.files) ? req.files : Object.values(req.files ?? {}).flat())];
    for (const file of uploaded) if (file?.path) void deleteImageByUrl(file.path);

    let statusCode = err.statusCode || 500;
    let message = err.message || 'Internal Server Error';

    // Mongoose bad ObjectId
    if (err.name === 'CastError') {
        message = `Resource not found`;
        statusCode = 404;
    }

    // Mongoose duplicate key
    if (err.code === 11000) {
        message = 'Duplicate field value entered';
        statusCode = 400;
    }

    // Mongoose validation error
    if (err.name === 'ValidationError') {
        message = Object.values(err.errors).map((val: any) => val.message).join(', ');
        statusCode = 400;
    }

    // Uploads: multer's own errors carry no status.
    if (err.name === 'MulterError') {
        statusCode = 400;
        message = err.code === 'LIMIT_FILE_SIZE' ? 'That file is too big.' : 'That file could not be uploaded.';
    }

    // More JSON than any part of the app sends, or JSON that cannot be read.
    if (err.type === 'entity.too.large') message = 'That is too big to send.';
    if (err.type === 'entity.parse.failed') message = 'Bad request';

    // Our own fault, not the caller's: kept for the platform admins to read.
    if (statusCode >= 500) {
        console.error(err);
        void Platform.recordError('server', { message, stack: err.stack, where: `${req.method} ${req.baseUrl}${req.route?.path ?? ''}` }, req.user?.id);
        if (process.env.NODE_ENV !== 'development') message = 'Something went wrong on our side. Please try again.';
    }

    res.status(statusCode).json({
        success: false,
        message,
        errors: err.errors || [],
        // Only include the stack trace when explicitly running in development —
        // defaulting the other way around leaked internals whenever NODE_ENV was
        // simply left unset in a deployment.
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
};
