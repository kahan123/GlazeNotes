const router = require('express').Router();
const n = require('../controllers/noteController');
const { protect } = require('../middleware/authMiddleware');

router.get('/public/:id', n.getPublicNote);
router.use(protect);
router.get('/search', n.searchNotes);
router.route('/').get(n.getNotes).post(n.createNote);
router.post('/:id/restore', n.restoreNote);
router.route('/:id').get(n.getNote).put(n.updateNote).delete(n.deleteNote);
module.exports = router;
