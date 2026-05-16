const jwt = require('jsonwebtoken');

const signToken = (user) => {
  const secret = process.env.JWT_SECRET || 'civicos-secret';
  const userId = user._id?.toString ? user._id.toString() : user._id || user.id;
  const payload = {
    id: userId,
    role: user.role,
  };
  return jwt.sign(payload, secret, { expiresIn: '30d' });
};

const verifyToken = (token) => {
  const secret = process.env.JWT_SECRET || 'civicos-secret';
  return jwt.verify(token, secret);
};

module.exports = { signToken, verifyToken };
