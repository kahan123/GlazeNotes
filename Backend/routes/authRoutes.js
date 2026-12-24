const router = require('express').Router();
const a = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/register', a.registerUser);
router.post('/login', a.loginUser);
router.post('/google', a.googleLogin);
router.post('/guest', a.guest);
router.post('/keep', protect, a.keepAccount);
router.get('/me', protect, a.getMe);
router.put('/avatar', protect, a.updateAvatar);
module.exports = router;
