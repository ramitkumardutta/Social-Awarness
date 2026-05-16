const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/authMiddleware');
const { heatmapHandler, trendsHandler, corruptionRiskHandler } = require('../controllers/analyticsController');

router.get('/heatmap', authenticate, heatmapHandler);
router.get('/trends', authenticate, trendsHandler);
router.get('/corruption-risk', authenticate, corruptionRiskHandler);

module.exports = router;
