const mongoose = require('mongoose');

let going = null;
/** One shared connection. A failed try is forgotten, so the next request tries again. */
exports.connect = () => {
    if (mongoose.connection.readyState === 1) return Promise.resolve();
    going ||= mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 }).catch((err) => { going = null; throw err; }).then(() => { going = null; });
    return going;
};
