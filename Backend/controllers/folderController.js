const { query, one } = require('../lib/db');
const { bad, isId, str } = require('../lib/clean');
const { folder: shape } = require('../lib/shape');

const fields = (body = {}) => ({ name: str(body.name, 40)?.trim(), color: /^#[0-9a-f]{6}$/i.test(body.color) ? body.color : null });

exports.getFolders = async (req, res) => res.json((await query('SELECT * FROM folders WHERE user_id = $1 ORDER BY created_at', [req.user.id])).map(shape));
exports.createFolder = async (req, res) => {
    const { name, color } = fields(req.body);
    if (!name) throw bad('Give the workspace a name.');
    res.status(201).json(shape(await one('INSERT INTO folders (user_id, name, color) VALUES ($1, $2, $3) RETURNING *', [req.user.id, name, color || '#4ce092'])));
};
exports.updateFolder = async (req, res) => {
    const { name, color } = fields(req.body);
    const f = isId(req.params.id) && (await one('UPDATE folders SET name = COALESCE($1, name), color = COALESCE($2, color) WHERE id = $3 AND user_id = $4 RETURNING *', [name || null, color, req.params.id, req.user.id]));
    if (!f) throw bad('That workspace doesn’t exist.', 404);
    res.json(shape(f));
};
/** The notes inside stay: the table sets their folder to empty by itself (ON DELETE SET NULL). */
exports.deleteFolder = async (req, res) => {
    const gone = isId(req.params.id) && (await one('DELETE FROM folders WHERE id = $1 AND user_id = $2 RETURNING id', [req.params.id, req.user.id]));
    if (!gone) throw bad('That workspace doesn’t exist.', 404);
    res.json({ id: gone.id });
};
