import { body } from 'express-validator';

export const courseValidation = [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('description').trim().notEmpty().withMessage('Description is required'),
    body('price').isNumeric().withMessage('Price must be a number'),
    body('level').optional().isIn(['beginner', 'intermediate', 'advanced']).withMessage('Invalid level')
];
