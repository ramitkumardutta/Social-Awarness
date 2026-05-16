const { ObjectId } = require('mongodb');
const { getDb } = require('../db');

const createNotification = async ({ userId, issueId, type, title, body }) => {
  const db = getDb();
  const result = await db.collection('notifications').insertOne({
    user_id: new ObjectId(userId),
    issue_id: issueId ? new ObjectId(issueId) : null,
    type,
    title,
    body,
    is_read: false,
    created_at: new Date(),
  });
  return { _id: result.insertedId, user_id: userId, issue_id: issueId, type, title, body, is_read: false };
};

const listNotifications = async (userId) => {
  const db = getDb();
  return await db
    .collection('notifications')
    .find({ user_id: new ObjectId(userId) })
    .sort({ created_at: -1 })
    .limit(100)
    .toArray();
};

const markNotificationRead = async (id, userId) => {
  const db = getDb();
  try {
    const result = await db.collection('notifications').findOneAndUpdate(
      { _id: new ObjectId(id), user_id: new ObjectId(userId) },
      { $set: { is_read: true } },
      { returnDocument: 'after' }
    );
    return result.value;
  } catch {
    return null;
  }
};

module.exports = { createNotification, listNotifications, markNotificationRead };
