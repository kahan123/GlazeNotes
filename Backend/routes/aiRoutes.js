const router = require('express').Router();
const ai = require('../controllers/aiController');

router.use(require('../middleware/authMiddleware').protect);
router.route('/chat/:noteId').get(ai.getChatHistory).post(ai.chatAI).delete(ai.clearChatHistory);
router.route('/ask').get(ai.askHistory).post(ai.askNotes).delete(ai.clearAsk);
router.post('/write', ai.write);
router.post('/suggest/:noteId', ai.suggest);
module.exports = router;
