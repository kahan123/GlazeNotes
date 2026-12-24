const router = require('express').Router();
const f = require('../controllers/folderController');

router.use(require('../middleware/authMiddleware').protect);
router.route('/').get(f.getFolders).post(f.createFolder);
router.route('/:id').put(f.updateFolder).delete(f.deleteFolder);
module.exports = router;
