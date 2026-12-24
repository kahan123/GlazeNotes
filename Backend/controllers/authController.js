const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { query, one } = require('../lib/db');
const { bad, str } = require('../lib/clean');
const samples = require('../lib/samples');

const reply = (u) => ({ _id: u.id, name: u.name, email: u.is_guest ? null : u.email, avatar: u.avatar, isGuest: u.is_guest, token: jwt.sign({ id: u.id }, process.env.JWT_SECRET, { expiresIn: u.is_guest ? '2d' : '30d' }) });
const mail = (v) => (typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? v.trim().toLowerCase().slice(0, 200) : null);
const byEmail = (email) => one('SELECT * FROM users WHERE email = $1', [email]);
const DUMMY = bcrypt.hashSync('no such account', 10);

const checked = (body = {}) => {
    const name = str(body.name, 80)?.trim(), email = mail(body.email), { password } = body;
    if (!name) throw bad('Tell us your name.');
    if (!email) throw bad('That email address doesn’t look right.');
    if (typeof password !== 'string' || password.length < 8) throw bad('Use at least 8 characters for the password.');
    return { name, email, password: password.slice(0, 200) };
};

exports.registerUser = async (req, res) => {
    const { name, email, password } = checked(req.body);
    if (await byEmail(email)) throw bad('There is already an account with this email. Sign in instead.', 409);
    const user = await one('INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING *', [name, email, await bcrypt.hash(password, 10)]);
    res.status(201).json(reply(user));
};

exports.loginUser = async (req, res) => {
    const email = mail(req.body?.email), { password } = req.body || {};
    const user = email ? await byEmail(email) : null;
    // always compare, so the time taken doesn't reveal which emails have accounts
    const right = await bcrypt.compare(typeof password === 'string' ? password : '', user?.password || DUMMY);
    if (!user || !right) throw bad('That email and password don’t match.', 401);
    res.json(reply(user));
};

/** One click, no form: a private account with sample notes. It can become a real one later, notes included. */
exports.guest = async (req, res) => {
    await query("DELETE FROM users WHERE is_guest AND created_at < now() - interval '3 days'");
    const user = await one("INSERT INTO users (name, email, is_guest) VALUES ('Guest', $1, true) RETURNING *", [`guest-${crypto.randomUUID()}@glazenotes.invalid`]);
    const ids = [];
    for (const [name, color] of samples.folders) ids.push((await one('INSERT INTO folders (user_id, name, color) VALUES ($1, $2, $3) RETURNING id', [user.id, name, color])).id);
    for (const [i, [title, folder, tags, pinned, content]] of samples.notes.entries()) {
        const preview = content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
        await query("INSERT INTO notes (user_id, folder_id, title, content, preview, tags, is_pinned, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, now() - $8 * interval '7 hours')", [user.id, ids[folder], title, content, preview, tags, pinned, i]);
    }
    res.status(201).json(reply(user));
};

/** A guest who wants to stay: same account, same notes, now with an email and a password. */
exports.keepAccount = async (req, res) => {
    if (!req.user.is_guest) throw bad('This account is already yours.');
    const { name, email, password } = checked(req.body);
    if (await byEmail(email)) throw bad('There is already an account with this email. Sign in instead.', 409);
    res.json(reply(await one('UPDATE users SET name = $1, email = $2, password = $3, is_guest = false WHERE id = $4 RETURNING *', [name, email, await bcrypt.hash(password, 10), req.user.id])));
};

exports.googleLogin = async (req, res) => {
    const token = str(req.body?.token, 4096);
    if (!token) throw bad('Google sign-in didn’t finish.');
    const ask = async (url, headers) => { const r = await fetch(url, { headers, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw bad('Google sign-in didn’t finish.', 401); return r.json(); };
    // a token made for another website must not open an account here
    const info = await ask(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`);
    if (info.aud !== process.env.GOOGLE_CLIENT_ID) throw bad('Google sign-in didn’t finish.', 401);
    const p = await ask('https://www.googleapis.com/oauth2/v3/userinfo', { Authorization: `Bearer ${token}` });
    const email = mail(p.email);
    if (!email || String(p.email_verified) !== 'true') throw bad('Confirm your email with Google first.', 401);
    const user = (await byEmail(email))
        ? await one('UPDATE users SET google_id = $1 WHERE email = $2 RETURNING *', [p.sub, email])
        : await one('INSERT INTO users (name, email, google_id, avatar) VALUES ($1, $2, $3, COALESCE($4, $5)) RETURNING *', [p.name || email.split('@')[0], email, p.sub, p.picture || null, 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix']);
    res.json(reply(user));
};

exports.getMe = async (req, res) => { const { token, ...me } = reply(req.user); res.json(me); };
exports.updateAvatar = async (req, res) => {
    const avatar = str(req.body?.avatar, 500);
    if (!avatar || !/^https:\/\//.test(avatar)) throw bad('Choose a picture.');
    res.json(reply(await one('UPDATE users SET avatar = $1 WHERE id = $2 RETURNING *', [avatar, req.user.id])));
};
