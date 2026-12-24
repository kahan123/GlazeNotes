const jwt = require('jsonwebtoken');
const { one } = require('../lib/db');
const { isId } = require('../lib/clean');

/** Lets a request through only with a valid token, and puts the person on req.user. */
exports.protect = async (req, res, next) => {
    const [kind, token] = (req.headers.authorization || '').split(' ');
    let id;
    try { if (kind === 'Bearer') ({ id } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })); } catch { /* expired or not ours */ }
    req.user = isId(id) ? await one('SELECT * FROM users WHERE id = $1', [id]) : null;
    if (!req.user) return res.status(401).json({ message: 'Sign in to continue.' });
    next();
};
