import { body } from 'express-validator';

export const chatValidation = [
    body('message').trim().notEmpty().withMessage('Message is required')
];
