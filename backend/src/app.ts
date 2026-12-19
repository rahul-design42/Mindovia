import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import routes from './routes';
import { errorHandler } from './middlewares/error.middleware';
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

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Global API rate limit, plus a much stricter one on auth endpoints to blunt
// brute-force/credential-stuffing and signup spam.
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 500, standardHeaders: true, legacyHeaders: false }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 100, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many tries. Please wait 15 minutes.' } }));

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
