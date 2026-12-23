const Note = require('../models/noteModel');
const Folder = require('../models/folderModel');
const Chat = require('../models/chatModel');
const { bad, isId, noteFields } = require('../lib/clean');
const { rank } = require('../lib/local/search.js');
const { tagsFor } = require('../lib/local/assistant.js');

const own = async (req) => {
    const note = isId(req.params.id) && (await Note.findOne({ _id: req.params.id, user: req.user.id }));
    if (!note) throw bad('That note no longer exists.', 404);
    return note;
};
const checkFolder = async (f, req) => { if (f.folder && !(await Folder.exists({ _id: f.folder, user: req.user.id }))) throw bad('That shelf doesn’t exist.'); };

const getNotes = async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1), limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const mine = { user: req.user.id };
    const [total, notes] = await Promise.all([Note.countDocuments(mine), Note.find(mine).select('-embedding').sort({ isPinned: -1, updatedAt: -1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean()]);
    res.json({ notes, pagination: { total, page, pages: Math.ceil(total / limit), hasMore: page * limit < total } });
};
const getNote = async (req, res) => res.json(await own(req));
const getPublicNote = async (req, res) => {
    const note = isId(req.params.id) && (await Note.findOne({ _id: req.params.id, isPublic: true }).select('title content updatedAt').lean());
    if (!note) throw bad('This note is private or no longer exists.', 404);
    res.json(note);
};
const createNote = async (req, res) => {
    const f = noteFields(req.body); await checkFolder(f, req);
    res.status(201).json(await Note.create({ title: 'Untitled', content: '<p></p>', ...f, user: req.user.id }));
};
const updateNote = async (req, res) => {
    const note = await own(req), f = noteFields(req.body); await checkFolder(f, req);
    note.set(f);
    // suggest tags once, when a note has none. What people set themselves is never replaced.
    if (f.content && !note.tags.length) note.tags = tagsFor(note);
    // pinning or moving a note isn't editing it
    await note.save({ timestamps: f.content !== undefined || f.title !== undefined });
    res.json(note);
};
const deleteNote = async (req, res) => {
    const note = await own(req);
    await Promise.all([note.deleteOne(), Chat.deleteMany({ user: req.user.id, noteId: note._id })]);
    res.json({ id: req.params.id });
};
const searchNotes = async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 300) : '';
    if (!q) return res.json({ results: [], searchType: 'none' });
    const notes = await Note.find({ user: req.user.id }).select('-embedding').lean();
    res.json({ results: rank(q, notes).slice(0, 60).map(({ note, score }) => ({ ...note, content: undefined, similarityScore: score })), searchType: 'local' });
};
module.exports = { getNotes, getNote, getPublicNote, createNote, updateNote, deleteNote, searchNotes };
