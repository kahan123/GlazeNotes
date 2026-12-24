/** Checks on everything that comes in from outside. */
const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

exports.bad = bad;
exports.isId = (id) => typeof id === 'string' && UUID.test(id);
exports.str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : undefined);

/** Only these fields can ever be written to a note, and only as the type they should be. Keys are column names. */
exports.noteFields = (body = {}) => {
    const out = {};
    if (typeof body.title === 'string') out.title = body.title.trim().slice(0, 300) || 'Untitled';
    if (typeof body.content === 'string') out.content = body.content || '<p></p>';
    if (typeof body.contentPreview === 'string') out.preview = body.contentPreview.slice(0, 300);
    if (Array.isArray(body.tags)) out.tags = [...new Set(body.tags.filter((t) => typeof t === 'string').map((t) => t.trim().toLowerCase().replace(/^#/, '').slice(0, 24)).filter(Boolean))].slice(0, 12);
    if (typeof body.isPinned === 'boolean') out.is_pinned = body.isPinned;
    if (typeof body.isPublic === 'boolean') out.is_public = body.isPublic;
    if (body.folder === null) out.folder_id = null;
    else if (body.folder !== undefined) { if (!exports.isId(body.folder)) throw bad('That workspace doesn’t exist.'); out.folder_id = body.folder; }
    return out;
};
