const { query, one } = require('../lib/db');
const { bad, isId, noteFields } = require('../lib/clean');
const { note: shape } = require('../lib/shape');
const { find } = require('../lib/find');

const gone = () => bad('That note no longer exists.', 404);
/** Every query carries the user's id, so nobody can reach a note by guessing its address. */
const own = async (req) => { const n = isId(req.params.id) && (await one('SELECT * FROM notes WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])); if (!n) throw gone(); return n; };
const checkFolder = async (f, req) => { if (f.folder_id && !(await one('SELECT 1 FROM folders WHERE id = $1 AND user_id = $2', [f.folder_id, req.user.id]))) throw bad('That workspace doesn’t exist.'); };

exports.getNotes = async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1), limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 20)), trash = req.query.trash === '1';
    const mine = `user_id = $1 AND deleted_at IS ${trash ? 'NOT NULL' : 'NULL'}`;
    const [rows, count] = await Promise.all([
        query(`SELECT * FROM notes WHERE ${mine} ORDER BY is_pinned DESC, updated_at DESC, id LIMIT $2 OFFSET $3`, [req.user.id, limit, (page - 1) * limit]),
        one(`SELECT count(*)::int AS total FROM notes WHERE ${mine}`, [req.user.id]),
    ]);
    res.json({ notes: rows.map(shape), pagination: { total: count.total, page, pages: Math.ceil(count.total / limit), hasMore: page * limit < count.total } });
};
exports.getNote = async (req, res) => res.json(shape(await own(req)));
exports.getPublicNote = async (req, res) => {
    const n = isId(req.params.id) && (await one('SELECT n.id, n.title, n.content, n.tags, n.updated_at, u.name AS author FROM notes n JOIN users u ON u.id = n.user_id WHERE n.id = $1 AND n.is_public AND n.deleted_at IS NULL', [req.params.id]));
    if (!n) throw bad('This note is private or no longer exists.', 404);
    res.json({ _id: n.id, title: n.title, content: n.content, tags: n.tags, updatedAt: n.updated_at, author: n.author });
};
exports.createNote = async (req, res) => {
    const f = noteFields(req.body); await checkFolder(f, req);
    const n = await one('INSERT INTO notes (user_id, title, content, preview, tags, folder_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *', [req.user.id, f.title || 'Untitled', f.content || '<p></p>', f.preview || '', f.tags || [], f.folder_id || null]);
    res.status(201).json(shape(n));
};
exports.updateNote = async (req, res) => {
    const note = await own(req), f = noteFields(req.body); await checkFolder(f, req);
    const keys = Object.keys(f); // only names from noteFields ever get here
    if (!keys.length) return res.json(shape(note));
    // pinning or moving a note isn't editing it, so its date stays
    const edited = 'content' in f || 'title' in f;
    const set = keys.map((k, i) => `${k} = $${i + 3}`).join(', ');
    res.json(shape(await one(`UPDATE notes SET ${set}${edited ? ', updated_at = now()' : ''} WHERE id = $1 AND user_id = $2 RETURNING *`, [note.id, req.user.id, ...Object.values(f)])));
};
/** The first delete moves a note to the bin. Deleting it there, or 30 days, removes it for good. */
exports.deleteNote = async (req, res) => {
    const note = await own(req);
    if (note.deleted_at) await query('DELETE FROM notes WHERE id = $1', [note.id]);
    else await query('UPDATE notes SET deleted_at = now(), is_public = false, is_pinned = false WHERE id = $1', [note.id]);
    await query("DELETE FROM notes WHERE user_id = $1 AND deleted_at < now() - interval '30 days'", [req.user.id]);
    res.json({ id: note.id, forever: !!note.deleted_at });
};
exports.restoreNote = async (req, res) => { const n = await own(req); res.json(shape(await one('UPDATE notes SET deleted_at = NULL WHERE id = $1 RETURNING *', [n.id]))); };
exports.searchNotes = async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 300) : '';
    if (!q) return res.json({ results: [], searchType: 'none' });
    const { results, type } = await find(req.user.id, q);
    res.json({ results: results.map(shape), searchType: type });
};
