/**
 * The database. In production DATABASE_URL points at Postgres (Neon). Without it the
 * same Postgres runs inside this process (PGlite), so the project starts with no setup.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text UNIQUE NOT NULL,
  password text,
  google_id text,
  avatar text NOT NULL DEFAULT 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
  is_guest boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#4ce092',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  folder_id uuid REFERENCES folders(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT 'Untitled',
  content text NOT NULL DEFAULT '<p></p>',
  preview text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  is_pinned boolean NOT NULL DEFAULT false,
  is_public boolean NOT NULL DEFAULT false,
  embedding float8[],
  embedded_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notes_of_user ON notes (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS folders_of_user ON folders (user_id);
CREATE TABLE IF NOT EXISTS messages (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  note_id uuid REFERENCES notes(id) ON DELETE CASCADE,  -- empty: a question about all notes
  role text NOT NULL CHECK (role IN ('user', 'ai')),
  text text NOT NULL,
  sources jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_of_chat ON messages (user_id, note_id, id);
`;

let db, ready;

function open() {
    const url = process.env.DATABASE_URL;
    if (url) {
        const { Pool } = require('pg');
        const pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 8000 });
        pool.on('error', (err) => console.error(`Database: ${err.message}`)); // a dropped idle connection is replaced
        return { query: (text, values) => pool.query(text, values), exec: (text) => pool.query(text), close: () => pool.end() };
    }
    const { PGlite } = require(process.env.LOCAL_PG || '@electric-sql/pglite');
    const lite = new PGlite(process.env.LOCAL_DB || undefined);
    return { query: (text, values) => lite.query(text, values), exec: (text) => lite.exec(text), close: () => lite.close() };
}

/** Opens the database and makes sure its tables exist. A failed try is forgotten, so the next request tries again. */
exports.connect = () => {
    ready ||= (async () => { db ||= open(); await db.exec(SCHEMA); })().catch((err) => { ready = null; throw err; });
    return ready;
};
/** Runs one SQL statement. Values always travel separately from the SQL, so input can never become a command. */
exports.query = async (text, values = []) => { await exports.connect(); return (await db.query(text, values)).rows; };
exports.one = async (text, values) => (await exports.query(text, values))[0] || null;
exports.close = async () => { await db?.close(); db = ready = null; };
