const { ObjectId } = require('mongodb');
const { getDb } = require('../db');

const createIssue = async (issue) => {
  const db = getDb();
  const result = await db.collection('issues').insertOne({
    reporter_id: new ObjectId(issue.reporter_id),
    title: issue.title,
    description: issue.description,
    category: issue.category,
    latitude: issue.latitude,
    longitude: issue.longitude,
    location: {
      type: 'Point',
      coordinates: [issue.longitude, issue.latitude],
    },
    address: issue.address,
    ward: issue.ward,
    severity_claimed: issue.severity_claimed || 'medium',
    severity_final: null,
    priority_score: issue.priority_score || 0,
    status: 'open',
    is_emergency: !!issue.is_emergency,
    is_duplicate: false,
    duplicate_of: null,
    upvote_count: 0,
    verification_count: 0,
    affected_population: 0,
    created_at: new Date(),
    updated_at: new Date(),
    closed_at: null,
  });
  return { _id: result.insertedId, ...issue };
};

const getIssueById = async (id) => {
  const db = getDb();
  try {
    return await db.collection('issues').findOne({ _id: new ObjectId(id) });
  } catch {
    return null;
  }
};

const listIssues = async ({ category, status, ward, search, limit = 50, offset = 0 }) => {
  const db = getDb();
  const filters = {};

  if (category) filters.category = category;
  if (status) filters.status = status;
  if (ward) filters.ward = ward;
  if (search) {
    filters.$or = [
      { title: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ];
  }

  return await db
    .collection('issues')
    .find(filters)
    .sort({ priority_score: -1, created_at: -1 })
    .skip(offset)
    .limit(limit)
    .toArray();
};

const updateIssue = async (id, fields) => {
  const db = getDb();
  try {
    const result = await db.collection('issues').findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { ...fields, updated_at: new Date() } },
      { returnDocument: 'after' }
    );
    return result.value;
  } catch {
    return null;
  }
};

const findDuplicateCandidates = async ({ latitude, longitude, radiusMeters = 100, category }) => {
  const db = getDb();
  const filters = {
    category,
    status: { $nin: ['closed', 'rejected'] },
    location: {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [longitude, latitude],
        },
        $maxDistance: radiusMeters,
      },
    },
  };

  return await db.collection('issues').find(filters).limit(10).toArray();
};

const findNearbyIssues = async ({ latitude, longitude, radiusMeters = 500, category, limit = 20 }) => {
  const db = getDb();
  const filters = {
    location: {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [longitude, latitude],
        },
        $maxDistance: radiusMeters,
      },
    },
  };

  if (category) filters.category = category;

  return await db.collection('issues').find(filters).limit(limit).toArray();
};

const addSupport = async (issueId, userId) => {
  const db = getDb();
  try {
    await db.collection('issue_supports').insertOne({
      issue_id: new ObjectId(issueId),
      user_id: new ObjectId(userId),
      created_at: new Date(),
    });
    await db.collection('issues').updateOne(
      { _id: new ObjectId(issueId) },
      { $inc: { upvote_count: 1 } }
    );
  } catch {
    // Duplicate support, ignore
  }
};

const addVerification = async ({ issueId, userId, verdict, evidenceUrl, note }) => {
  const db = getDb();
  await db.collection('issue_verifications').updateOne(
    { issue_id: new ObjectId(issueId), user_id: new ObjectId(userId) },
    {
      $set: {
        issue_id: new ObjectId(issueId),
        user_id: new ObjectId(userId),
        verdict,
        evidence_url: evidenceUrl,
        note,
        created_at: new Date(),
      },
    },
    { upsert: true }
  );

  const count = await db.collection('issue_verifications').countDocuments({ issue_id: new ObjectId(issueId) });
  await db.collection('issues').updateOne(
    { _id: new ObjectId(issueId) },
    { $set: { verification_count: count } }
  );
};

const getSupportExists = async (issueId, userId) => {
  const db = getDb();
  const result = await db.collection('issue_supports').findOne({
    issue_id: new ObjectId(issueId),
    user_id: new ObjectId(userId),
  });
  return !!result;
};

module.exports = {
  createIssue,
  getIssueById,
  listIssues,
  updateIssue,
  findDuplicateCandidates,
  addSupport,
  addVerification,
  getSupportExists,
};
