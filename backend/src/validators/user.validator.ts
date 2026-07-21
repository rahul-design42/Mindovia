import { body } from 'express-validator';

export const updateProfileValidation = [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
    body('preferences').optional().isObject().withMessage('Preferences must be an object')
];
