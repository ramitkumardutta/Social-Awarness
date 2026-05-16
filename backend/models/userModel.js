const { ObjectId } = require('mongodb');
const { getDb } = require('../db');

const findByEmail = async (email) => {
  const db = getDb();
  return await db.collection('users').findOne({ email: email.toLowerCase() });
};

const findByPhone = async (phone) => {
  const db = getDb();
  return await db.collection('users').findOne({ phone });
};

const findById = async (id) => {
  const db = getDb();
  try {
    return await db.collection('users').findOne({ _id: new ObjectId(id) });
  } catch {
    return null;
  }
};

const createUser = async ({ name, email, phone, passwordHash, role }) => {
  const db = getDb();
  const result = await db.collection('users').insertOne({
    name,
    email: email ? email.toLowerCase() : null,
    phone,
    password_hash: passwordHash,
    role: role || 'citizen',
    trust_score: 1.0,
    ward: null,
    avatar_url: null,
    is_active: true,
    created_at: new Date(),
    updated_at: new Date(),
  });
  return { _id: result.insertedId, name, email, phone, role, trust_score: 1.0 };
};

const findByIdentifier = async (identifier) => {
  const db = getDb();
  return await db.collection('users').findOne({
    $or: [{ email: identifier.toLowerCase() }, { phone: identifier }],
  });
};

module.exports = {
  findByEmail,
  findByPhone,
  findById,
  createUser,
  findByIdentifier,
};
