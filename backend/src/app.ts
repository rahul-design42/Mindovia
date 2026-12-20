import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import routes from './routes';
import { errorHandler } from './middlewares/error.middleware';
import { examLimit, generalLimit, signInLimit } from './middlewares/limits.middleware';
import { maintenanceGate } from './routes/admin.routes';
import pages from './routes/pages';

const app = express();

// Behind a host such as Render the real caller is in a header set by its proxies.
// Without this every user would share one rate limit.
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 1));

app.use(helmet());

// CORS_ORIGIN can be a comma-separated list of allowed web origins (e.g. the Expo
// web build's domain). Native mobile clients don't send an Origin header at all,
// so they're unaffected by this allow-list. Defaults to "*" only when unset, which
// keeps local development working without extra config.
const allowedOrigins = process.env.CORS_ORIGIN?.split(',').map(o => o.trim());
app.use(cors({
    origin: allowedOrigins && allowedOrigins.length > 0 ? allowedOrigins : '*',
}));

// Counted before the body is read, so a flood costs nothing to refuse.
app.use('/api', generalLimit, examLimit);
app.use('/api/auth', signInLimit);

// The largest thing sent as JSON is a question with a long model answer. Files go another way (multer, with limits of their own).
app.use(express.json({ limit: '200kb' }));
app.use(express.urlencoded({ extended: false, limit: '20kb' }));

// Lightweight health check for uptime monitors (e.g. Render, UptimeRobot).
// Kept outside /api so it isn't subject to the API rate limiter.
app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
});

// A key such as "$ne" inside a request would be read by MongoDB as an instruction.
const hasOperator = (v: unknown): boolean =>
    !!v && typeof v === 'object' && Object.entries(v).some(([k, x]) => k.startsWith('$') || hasOperator(x));
app.use('/api', (req, res, next) => {
    if (hasOperator(req.body) || hasOperator(req.query)) return res.status(400).json({ success: false, message: 'Bad request' });
    next();
});

app.use('/api', maintenanceGate);
app.use('/api', routes);

// The public pages the app stores ask for: privacy, terms, and how to delete an account.
app.use(pages);

// An address that does not exist answers in the same shape as every other error.
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Not found', errors: [] });
});

app.use(errorHandler);

export default app;
