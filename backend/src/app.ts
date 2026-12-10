import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import routes from './routes';
import { errorHandler } from './middlewares/error.middleware';

const app = express();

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
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: 'Too many attempts, please try again later.' }));

// Lightweight health check for uptime monitors (e.g. Render, UptimeRobot).
// Kept outside /api so it isn't subject to the API rate limiter.
app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
});

app.use('/api', routes);

app.use(errorHandler);

export default app;
