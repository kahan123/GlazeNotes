const Folder = require('../models/folderModel');
const Note = require('../models/noteModel');
const { bad, isId, str } = require('../lib/clean');

const getFolders = async (req, res) => res.json(await Folder.find({ user: req.user.id }).sort({ createdAt: 1 }));
const createFolder = async (req, res) => {
    const name = str(req.body?.name, 40)?.trim(), color = /^#[0-9a-f]{6}$/i.test(req.body?.color) ? req.body.color : '#3E9C7C';
    if (!name) throw bad('Give the shelf a name.');
    res.status(201).json(await Folder.create({ user: req.user.id, name, color }));
};
const deleteFolder = async (req, res) => {
    const gone = isId(req.params.id) && (await Folder.findOneAndDelete({ _id: req.params.id, user: req.user.id }));
    if (!gone) throw bad('That shelf doesn’t exist.', 404);
    await Note.updateMany({ folder: gone._id, user: req.user.id }, { folder: null }, { timestamps: false });
    res.json({ id: req.params.id });
};
module.exports = { getFolders, createFolder, deleteFolder };
