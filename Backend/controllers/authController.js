const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/userModel');
const { bad, str } = require('../lib/clean');

const reply = (user) => ({ _id: user.id, name: user.name, email: user.email, avatar: user.avatar, token: jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '30d' }) });
const mail = (v) => (typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? v.trim().toLowerCase() : null);
// older accounts were stored with whatever capitals were typed
const byEmail = async (raw, email) => (await User.findOne({ email })) || User.findOne({ email: String(raw).trim() });
const DUMMY = bcrypt.hashSync('no such account', 10);

const registerUser = async (req, res) => {
    const name = str(req.body?.name, 80)?.trim(), email = mail(req.body?.email), { password } = req.body || {};
    if (!name) throw bad('Tell us your name.');
    if (!email) throw bad('That email address doesn’t look right.');
    if (typeof password !== 'string' || password.length < 8) throw bad('Use at least 8 characters for the password.');
    if (await byEmail(req.body.email, email)) throw bad('There is already an account with this email. Sign in instead.', 409);
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
    res.status(201).json(reply(user));
};

const loginUser = async (req, res) => {
    const email = mail(req.body?.email), { password } = req.body || {};
    const user = email ? await byEmail(req.body.email, email) : null;
    // always compare, so the time taken doesn't reveal which emails have accounts
    const right = await bcrypt.compare(typeof password === 'string' ? password : '', user?.password || DUMMY);
    if (!user || !right) throw bad('That email and password don’t match.', 401);
    res.json(reply(user));
};

const googleLogin = async (req, res) => {
    const token = str(req.body?.token, 4096);
    if (!token) throw bad('Google sign-in didn’t finish.');
    const ask = async (url, headers) => { const r = await fetch(url, { headers, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw bad('Google sign-in didn’t finish.', 401); return r.json(); };
    // a token made for another website must not open an account here
    const info = await ask(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(token)}`);
    if (info.aud !== process.env.GOOGLE_CLIENT_ID) throw bad('Google sign-in didn’t finish.', 401);
    const p = await ask('https://www.googleapis.com/oauth2/v3/userinfo', { Authorization: `Bearer ${token}` });
    const email = mail(p.email);
    if (!email || String(p.email_verified) !== 'true') throw bad('Confirm your email with Google first.', 401);
    const user = (await byEmail(p.email, email)) || new User({ name: p.name || email.split('@')[0], email });
    user.googleId = p.sub; if (p.picture) user.avatar = p.picture;
    await user.save();
    res.json(reply(user));
};

const getMe = async (req, res) => res.json(req.user);
const updateAvatar = async (req, res) => {
    const avatar = str(req.body?.avatar, 500);
    if (!avatar || !/^https:\/\//.test(avatar)) throw bad('Choose a picture.');
    req.user.avatar = avatar; await req.user.save(); res.json(reply(req.user));
};
module.exports = { registerUser, loginUser, googleLogin, getMe, updateAvatar };
