const { calculateFinalSeverity, calculatePriorityScore, isDuplicateCandidate } = require('../services/aiService');
const { emitNotification } = require('../services/socketService');
const {
  createIssue,
  getIssueById,
  listIssues,
  updateIssue,
  findDuplicateCandidates,
  findNearbyIssues,
  addSupport,
  addVerification,
  getSupportExists,
} = require('../models/issueModel');

const reportIssue = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      latitude,
      longitude,
      address,
      ward,
      severity_claimed,
      is_emergency,
    } = req.body;

    const issueData = {
      reporter_id: req.user.id,
      title,
      description,
      category,
      latitude,
      longitude,
      address,
      ward,
      severity_claimed: severity_claimed || 'medium',
      is_emergency: !!is_emergency,
      priority_score: 0,
    };

    const duplicates = await findDuplicateCandidates({ latitude, longitude, category });
    const duplicateMatches = duplicates.filter((candidate) =>
      isDuplicateCandidate({
        categoryA: issueData.category,
        categoryB: candidate.category,
        titleA: issueData.title,
        titleB: candidate.title,
        descriptionA: issueData.description,
        descriptionB: candidate.description,
        distanceMeters: candidate.distance_meters,
      })
    );

    if (duplicateMatches.length) {
      return res.status(409).json({
        success: false,
        message: 'Similar complaint exists already.',
        duplicates: duplicateMatches.slice(0, 3),
      });
    }

    const issue = await createIssue(issueData);
    emitNotification('issue.created', { issueId: issue.id, title: issue.title, category: issue.category });

    res.status(201).json({ success: true, issue });
  } catch (error) {
    next(error);
  }
};

const getIssuesHandler = async (req, res, next) => {
  try {
    const { category, status, ward, search, page = 1, limit = 50 } = req.query;
    const offset = (Math.max(parseInt(page, 10), 1) - 1) * parseInt(limit, 10);
    const issues = await listIssues({ category, status, ward, search, limit: parseInt(limit, 10), offset });
    res.json({ success: true, issues });
  } catch (error) {
    next(error);
  }
};

const getNearbyIssuesHandler = async (req, res, next) => {
  try {
    const { lat, lng, category, radius = 500, limit = 20 } = req.query;

    if (!lat || !lng) {
      return res.status(400).json({ success: false, message: 'Latitude and longitude are required' });
    }

    const issues = await findNearbyIssues({
      latitude: parseFloat(lat),
      longitude: parseFloat(lng),
      radiusMeters: parseInt(radius, 10),
      category,
      limit: parseInt(limit, 10),
    });

    res.json({ success: true, issues });
  } catch (error) {
    next(error);
  }
};

const getIssueByIdHandler = async (req, res, next) => {
  try {
    const issue = await getIssueById(req.params.id);
    if (!issue) {
      return res.status(404).json({ message: 'Issue not found' });
    }
    res.json({ success: true, issue });
  } catch (error) {
    next(error);
  }
};

const updateIssueHandler = async (req, res, next) => {
  try {
    const issue = await getIssueById(req.params.id);
    if (!issue) {
      return res.status(404).json({ message: 'Issue not found' });
    }

    if (req.user.role !== 'admin' && req.user.id !== issue.reporter_id) {
      return res.status(403).json({ message: 'You are not allowed to update this issue' });
    }

    const update = {};
    const fields = [
      'title',
      'description',
      'category',
      'latitude',
      'longitude',
      'address',
      'ward',
      'status',
      'is_emergency',
      'is_duplicate',
      'duplicate_of',
      'severity_claimed',
      'priority_score',
      'closed_at',
    ];

    fields.forEach((field) => {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        update[field] = req.body[field];
      }
    });

    if (Object.prototype.hasOwnProperty.call(update, 'severity_claimed')) {
      const finalSeverity = calculateFinalSeverity({
        userClaim: convertSeverity(update.severity_claimed),
        communityVerification: issue.verification_count || 0,
        aiAnalysis: issue.severity_final || 1,
      });
      update.severity_final = finalSeverity;
    }

    const updated = await updateIssue(req.params.id, update);
    emitNotification('issue.updated', { issueId: updated.id, status: updated.status });

    res.json({ success: true, issue: updated });
  } catch (error) {
    next(error);
  }
};

const convertSeverity = (value) => {
  if (!value) return 1;
  const map = {
    low: 1,
    medium: 2,
    high: 3,
    critical: 4,
  };
  if (typeof value === 'number') return value;
  return map[value] || 2;
};

const supportIssue = async (req, res, next) => {
  try {
    const { id } = req.params;
    const issue = await getIssueById(id);
    if (!issue) {
      return res.status(404).json({ message: 'Issue not found' });
    }

    const alreadySupported = await getSupportExists(id, req.user.id);
    if (alreadySupported) {
      return res.status(400).json({ message: 'You already supported this issue' });
    }

    await addSupport(id, req.user.id);
    emitNotification('issue.supported', { issueId: id, userId: req.user.id });

    res.json({ success: true, message: 'Issue supported' });
  } catch (error) {
    next(error);
  }
};

const verifyIssue = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { verdict, evidence_url, note } = req.body;
    const issue = await getIssueById(id);
    if (!issue) {
      return res.status(404).json({ message: 'Issue not found' });
    }

    await addVerification({ issueId: id, userId: req.user.id, verdict, evidenceUrl: evidence_url, note });
    emitNotification('issue.verified', { issueId: id, verdict, userId: req.user.id });

    res.json({ success: true, message: 'Verification recorded' });
  } catch (error) {
    next(error);
  }
};

const uploadIssueImage = async (req, res, next) => {
  try {
    if (!req.file || !req.file.path) {
      return res.status(400).json({ message: 'File upload failed' });
    }
    const publicId = req.file.filename || req.file.public_id || null;
    res.json({ success: true, url: req.file.path, public_id: publicId });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  reportIssue,
  getIssuesHandler,
  getNearbyIssuesHandler,
  getIssueByIdHandler,
  updateIssueHandler,
  supportIssue,
  verifyIssue,
  uploadIssueImage,
};
