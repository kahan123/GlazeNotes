const mongoose = require('mongoose');

const bad = (message, status = 400) => Object.assign(new Error(message), { status });
exports.bad = bad;
exports.isId = (id) => typeof id === 'string' && mongoose.isValidObjectId(id);
exports.str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : undefined);

/** Only these fields can ever be written, and only as the type they should be. */
exports.noteFields = (body = {}) => {
    const out = {};
    if (typeof body.title === 'string') out.title = body.title.trim().slice(0, 300) || 'Untitled';
    if (typeof body.content === 'string') out.content = body.content || '<p></p>';
    if (typeof body.contentPreview === 'string') out.contentPreview = body.contentPreview.slice(0, 300);
    if (Array.isArray(body.tags)) out.tags = [...new Set(body.tags.filter((t) => typeof t === 'string').map((t) => t.trim().toLowerCase().slice(0, 24)).filter(Boolean))].slice(0, 12);
    if (typeof body.isPinned === 'boolean') out.isPinned = body.isPinned;
    if (typeof body.isPublic === 'boolean') out.isPublic = body.isPublic;
    if (body.folder === null) out.folder = null;
    else if (body.folder !== undefined) { if (!exports.isId(body.folder)) throw bad('That shelf doesn’t exist.'); out.folder = body.folder; }
    return out;
};
