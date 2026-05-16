const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/authMiddleware');
const { uploadSingle } = require('../middleware/uploadMiddleware');
const {
  reportIssue,
  getIssuesHandler,
  getNearbyIssuesHandler,
  getIssueByIdHandler,
  updateIssueHandler,
  supportIssue,
  verifyIssue,
  uploadIssueImage,
} = require('../controllers/issueController');

router.get('/', authenticate, getIssuesHandler);
router.get('/nearby', authenticate, getNearbyIssuesHandler);
router.post('/', authenticate, reportIssue);
router.get('/:id', authenticate, getIssueByIdHandler);
router.put('/:id', authenticate, updateIssueHandler);
router.post('/:id/support', authenticate, supportIssue);
router.post('/:id/verify', authenticate, verifyIssue);
router.post('/:id/images', authenticate, uploadSingle, uploadIssueImage);

module.exports = router;
