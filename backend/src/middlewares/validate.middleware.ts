import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';
import ApiError from '../utils/ApiError';

/** Put after a list of rules. Replies with the first problem, in words the person can act on. */
export const ValidateRequest = (req: Request, _res: Response, next: NextFunction) => {
  // Values are left out of the errors so passwords are never echoed back.
  const errors = validationResult(req).array({ onlyFirstError: true }).map((e) => ({ field: (e as any).path, message: e.msg }));
  next(errors.length ? new ApiError(400, errors[0].message, errors) : undefined);
};
