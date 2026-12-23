const notFound = (req, res) => res.status(404).json({ message: 'There is nothing at this address.' });

// Express needs all four arguments to know this handles errors
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ message: status >= 500 ? 'Something broke on our side. Try again.' : err.message });
};
module.exports = { errorHandler, notFound };
