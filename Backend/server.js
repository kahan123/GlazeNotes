require('dotenv').config();
const app = require('./app');
const { connect } = require('./lib/db');

// On Vercel the app is imported and called; anywhere else it listens itself.
if (require.main === module) {
    const port = process.env.PORT || 5000;
    connect().then(() => app.listen(port, () => console.log(`GlazeNotes API on port ${port}${process.env.DATABASE_URL ? '' : ' (database in memory)'}`))).catch((err) => { console.error(`Database: ${err.message}`); process.exit(1); });
}
module.exports = app;
