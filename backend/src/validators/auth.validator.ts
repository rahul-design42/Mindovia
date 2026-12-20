import { body, ValidationChain } from 'express-validator';
import { readBirthDate } from '../utils/age';
import { passwordProblem } from '../utils/password';

const YEAR = new Date().getFullYear();

const text = (field: string, label: string, max: number) =>
  body(field).isString().withMessage(`${label} is required`).bail().trim()
    .isLength({ min: 1, max }).withMessage(`${label} must be 1 to ${max} characters`);

export const email = (): ValidationChain =>
  body('email').isString().bail().trim().toLowerCase().isEmail().withMessage('Enter a valid email address');

export const newPassword = (field = 'password'): ValidationChain =>
  body(field).isString().bail()
    // At sign-up the person's name and email come with it; later the service checks against the account's own.
    .custom((v: string, { req }) => {
      const text = (x: unknown) => (typeof x === 'string' ? x : undefined);
      const { username, email, displayName } = (req as any).body;
      const problem = passwordProblem(v, { username: text(username), email: text(email), displayName: text(displayName) });
      if (problem) throw new Error(problem);
      return true;
    })
    // bcrypt ignores everything after 72 bytes.
    .custom((v: string) => Buffer.byteLength(v) <= 72).withMessage('That password is too long');

export const code = () => body('code').isString().bail().matches(/^[0-9]{6}$/).withMessage('Enter the 6-digit code');
export const token = (field: string) => body(field).isString().notEmpty().withMessage('Please start again');
export const given = (field: string, label: string) => body(field).isString().notEmpty().withMessage(`${label} is required`);

export const username = () =>
  body('username').isString().bail().trim().toLowerCase()
    .matches(/^[a-z0-9_]{3,30}$/).withMessage('Usernames use 3 to 30 letters, numbers or _');
export const displayName = () => text('displayName', 'Your name', 60);
export const goal = () => [
  body('targetExamination').optional({ values: 'null' }).isString().bail().trim().isLength({ max: 80 }).withMessage('The exam name is too long'),
  body('targetYear').optional({ values: 'null' }).isInt({ min: YEAR, max: YEAR + 10 }).withMessage('Choose a year from now on').toInt()
];

// An institution account is made together with its institution, so there is never one without the other.
const KINDS = ['Coaching centre', 'School', 'College'];
const institution = () =>
  body('institution').custom((v, { req }) => {
    if (req.body.role !== 'institution') return true;
    const long = (x: unknown, max: number) => x !== undefined && (typeof x !== 'string' || x.trim().length > max);
    if (!v || typeof v !== 'object' || typeof v.name !== 'string' || !v.name.trim()) throw new Error('Give your institution a name');
    if (long(v.name, 120)) throw new Error('The institution name is too long');
    if (!KINDS.includes(v.institutionType)) throw new Error('Choose what kind of place it is');
    if (long(v.city, 80) || long(v.description, 1000)) throw new Error('The institution details are too long');
    return true;
  });

/** Only students are asked. Outside sign-up there is no role in the request, and the route itself is for students. */
const asked = (req: any) => !req.body.role || req.body.role === 'student';
/** A student's date of birth. */
export const ageRules = () => [
  body('birthDate').custom((v, { req }) => {
    if (asked(req) && !readBirthDate(v)) throw new Error('Enter your date of birth');
    return true;
  })
];
export const agreed = () => body('agree').custom((v) => v === true).withMessage('Please agree to the terms and the privacy policy');

export const registerRules = [
  body('role').isIn(['student', 'teacher', 'institution']).withMessage('Choose who you are'),
  displayName(), username(), email(), newPassword(), ...goal(), institution(),
  ...ageRules(), agreed()
];
