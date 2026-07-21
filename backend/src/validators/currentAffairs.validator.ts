import { body } from 'express-validator';

export const createCurrentAffairValidation = [
  body('title').notEmpty().withMessage('Title is required').isString(),
  body('summary').optional().isString(),
  body('category').optional().isString(),
  body('publishedAt').optional().isISO8601().withMessage('Must be a valid date format')
];
