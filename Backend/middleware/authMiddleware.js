const jwt = require('jsonwebtoken');
const User = require('../models/userModel');

const protect = async (req, res, next) => {
    const [kind, token] = (req.headers.authorization || '').split(' ');
    let id;
    try { if (kind === 'Bearer') ({ id } = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })); } catch { /* expired or not ours */ }
    req.user = id ? await User.findById(id).select('-password') : null;
    if (!req.user) return res.status(401).json({ message: 'Sign in to continue.' });
    next();
};
module.exports = { protect };
