const { ObjectId } = require('mongodb');
const { getDb } = require('../db');

const createWorkOrder = async (payload) => {
  const db = getDb();
  const result = await db.collection('work_orders').insertOne({
    issue_id: new ObjectId(payload.issue_id),
    contractor_id: new ObjectId(payload.contractor_id),
    department_id: payload.department_id ? new ObjectId(payload.department_id) : null,
    estimated_cost: payload.estimated_cost,
    status: payload.status || 'pending',
    before_image_url: null,
    after_image_url: null,
    before_geo_lat: null,
    before_geo_lng: null,
    after_geo_lat: null,
    after_geo_lng: null,
    actual_cost: null,
    ai_proof_valid: null,
    ai_proof_notes: null,
    assigned_at: new Date(),
    started_at: null,
    completed_at: null,
    verified_at: null,
  });
  return { _id: result.insertedId, ...payload };
};

const getWorkOrderById = async (id) => {
  const db = getDb();
  try {
    return await db.collection('work_orders').findOne({ _id: new ObjectId(id) });
  } catch {
    return null;
  }
};

const listWorkOrders = async ({ contractorId, issueId } = {}) => {
  const db = getDb();
  const filters = {};

  if (contractorId) filters.contractor_id = new ObjectId(contractorId);
  if (issueId) filters.issue_id = new ObjectId(issueId);

  return await db.collection('work_orders').find(filters).sort({ assigned_at: -1 }).toArray();
};

const updateWorkOrder = async (id, fields) => {
  const db = getDb();
  try {
    const result = await db.collection('work_orders').findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: fields },
      { returnDocument: 'after' }
    );
    return result.value;
  } catch {
    return null;
  }
};

const findContractorById = async (id) => {
  const db = getDb();
  try {
    return await db.collection('contractors').findOne({ _id: new ObjectId(id) });
  } catch {
    return null;
  }
};

const updateContractorScore = async (contractorId, scoreDelta) => {
  const db = getDb();
  try {
    const result = await db.collection('contractors').findOneAndUpdate(
      { _id: new ObjectId(contractorId) },
      {
        $inc: { reliability_score: scoreDelta },
        $set: { updated_at: new Date() },
      },
      { returnDocument: 'after' }
    );
    return result.value;
  } catch {
    return null;
  }
};

module.exports = {
  createWorkOrder,
  getWorkOrderById,
  listWorkOrders,
  updateWorkOrder,
  findContractorById,
  updateContractorScore,
};
