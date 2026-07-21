import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import mongoose from 'mongoose';

export const generateToken = (userId: mongoose.Types.ObjectId | string, role: string) => {
    return jwt.sign({ userId, role }, config.JWT_SECRET, {
        expiresIn: '30d',
    });
};
