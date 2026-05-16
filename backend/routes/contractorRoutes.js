const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/authMiddleware');
const { uploadSingle } = require('../middleware/uploadMiddleware');
const {
  createWorkOrderHandler,
  uploadProofHandler,
  listWorkOrdersHandler,
  updateContractorScoreHandler,
} = require('../controllers/contractorController');

router.post('/work-orders', authenticate, createWorkOrderHandler);
router.get('/work-orders', authenticate, listWorkOrdersHandler);
router.post('/upload-proof', authenticate, uploadSingle, uploadProofHandler);
router.post('/contractor-score', authenticate, updateContractorScoreHandler);

module.exports = router;
