const jwt = require('jsonwebtoken');
const { getDb } = require('../db');
const { ObjectId } = require('mongodb');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authorization token missing' });
    }

    const token = authHeader.split(' ')[1];
    const secret = process.env.JWT_SECRET || 'civicos-secret';
    const payload = jwt.verify(token, secret);

    const db = getDb();
    const user = await db.collection('users').findOne({ _id: new ObjectId(payload.id) });

    if (!user) {
      return res.status(401).json({ message: 'Invalid token' });
    }

    req.user = { ...user, id: user._id };
    next();
  } catch (error) {
    next(error);
  }
};

const authorize = (allowedRoles = []) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  if (allowedRoles.length && !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Forbidden' });
  }
  next();
};

module.exports = { authenticate, authorize };
