const express = require('express');
const router = express.Router();
const {
  register,
  login,
  requestOtp,
  verifyOtp,
  me,
} = require('../controllers/authController');
const { authenticate } = require('../middleware/authMiddleware');
const {
  validateRegister,
  validateLogin,
  validateOtpRequest,
  validateOtpVerify,
} = require('../validators/authValidator');

router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.post('/request-otp', validateOtpRequest, requestOtp);
router.post('/verify-otp', validateOtpVerify, verifyOtp);
router.get('/me', authenticate, me);

module.exports = router;
