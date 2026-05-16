const bcrypt = require('bcryptjs');
const {
  findByEmail,
  findByPhone,
  createUser,
  findByIdentifier,
  findById,
} = require('../models/userModel');
const { signToken } = require('../services/jwtService');

const register = async (req, res, next) => {
  try {
    const { name, email, phone, password, role } = req.body;

    const normalizedEmail = email ? email.toLowerCase().trim() : null;
    const normalizedPhone = phone ? phone.trim() : null;

    if (!normalizedEmail && !normalizedPhone) {
      return res.status(400).json({ message: 'Email or phone is required' });
    }

    const existingEmail = normalizedEmail ? await findByEmail(normalizedEmail) : null;
    const existingPhone = normalizedPhone ? await findByPhone(normalizedPhone) : null;

    if (existingEmail || existingPhone) {
      return res.status(409).json({ message: 'User already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await createUser({ name, email: normalizedEmail, phone: normalizedPhone, passwordHash, role });
    const token = signToken(user);

    res.status(201).json({ success: true, token, user });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { identifier, password } = req.body;
    const user = await findByIdentifier(identifier);

    if (!user || !user.password_hash) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = signToken(user);
    const publicUser = await findById(user.id);
    res.json({ success: true, token, user: publicUser });
  } catch (error) {
    next(error);
  }
};

const requestOtp = async (req, res, next) => {
  try {
    const { phone } = req.body;
    const otpCode = process.env.NODE_ENV === 'production' ? '******' : '123456';

    // In production this should integrate with Firebase Auth or SMS provider.
    res.json({ success: true, message: 'OTP sent to phone', otp: otpCode });
  } catch (error) {
    next(error);
  }
};

const verifyOtp = async (req, res, next) => {
  try {
    const { phone, code } = req.body;
    const expected = process.env.NODE_ENV === 'production' ? process.env.OTP_SECRET || '000000' : '123456';

    if (code !== expected) {
      return res.status(401).json({ message: 'OTP verification failed' });
    }

    let user = await findByPhone(phone.trim());
    if (!user) {
      user = await createUser({ name: `User ${phone}`, phone: phone.trim(), passwordHash: null, role: 'citizen' });
    }

    const token = signToken(user);
    const userId = user._id || user.id;
    const publicUser = await findById(userId);
    res.json({ success: true, token, user: publicUser });
  } catch (error) {
    next(error);
  }
};

const me = async (req, res, next) => {
  try {
    const userId = req.user.id || req.user._id;
    const user = await findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

module.exports = { register, login, requestOtp, verifyOtp, me };
