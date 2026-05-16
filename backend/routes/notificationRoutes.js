const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/authMiddleware');
const {
  listNotificationsHandler,
  createNotificationHandler,
  markReadHandler,
} = require('../controllers/notificationController');

router.get('/', authenticate, listNotificationsHandler);
router.post('/', authenticate, createNotificationHandler);
router.put('/:id/read', authenticate, markReadHandler);

module.exports = router;
