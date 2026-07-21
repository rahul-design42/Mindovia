import { body } from 'express-validator';

export const postValidation = [
    body('content').trim().notEmpty().withMessage('Content is required').isLength({ max: 5000 }).withMessage('Content too long')
];

export const commentValidation = [
    body('content').trim().notEmpty().withMessage('Content is required')
];
