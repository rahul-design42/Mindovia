import { body } from 'express-validator';

export const testValidation = [
    body('title').trim().notEmpty().withMessage('Title is required'),
    body('subjectId').trim().notEmpty().withMessage('Subject ID is required'),
    body('duration').isNumeric().withMessage('Duration must be a number in minutes'),
    body('totalMarks').isNumeric().withMessage('Total marks must be a number')
];
