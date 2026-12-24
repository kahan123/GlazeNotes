const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { connect } = require('./lib/db');
const { errorHandler, notFound } = require('./middleware/errorMiddleware');

const app = express();
app.set('trust proxy', 1); // one proxy in front, so limits count real visitors
app.disable('x-powered-by');
app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' }); next(); });
app.use(cors()); // sign-in uses a bearer token, never a cookie, so any origin is safe
app.use(express.json({ limit: '2mb' }));

const limit = (windowMs, max, message) => rateLimit({ windowMs, limit: max, standardHeaders: true, legacyHeaders: false, message: { message } });
app.get('/', (req, res) => res.json({ name: 'GlazeNotes API', ok: true }));
app.use('/api', limit(15 * 60e3, 900, 'Too many requests. Try again in a few minutes.'));
app.use('/api', (req, res, next) => connect().then(() => next(), () => res.status(503).json({ message: 'The database isn’t answering. Try again in a minute.' })));
app.get('/api/health', (req, res) => res.json({ ok: true, ai: require('./lib/ai').available() }));
app.use('/api/auth', limit(60e3, 12, 'Too many tries. Wait a minute, then try again.'), require('./routes/authRoutes'));
app.use('/api/notes', require('./routes/noteRoutes'));
app.use('/api/folders', require('./routes/folderRoutes'));
app.use('/api/ai', limit(60e3, 20, 'That’s a lot of questions. Wait a minute, then ask again.'), require('./routes/aiRoutes'));
app.use(notFound);
app.use(errorHandler);
module.exports = app;
