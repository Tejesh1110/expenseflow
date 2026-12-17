import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { DEFAULT_CATEGORIES } from '../utils/defaultCategories.js';
import { loginSchema, parseWithSchema, registerSchema } from '../utils/validation.js';

function signAuthToken(userId) {
  return jwt.sign({ sub: userId.toString() }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function getBcryptRounds() {
  return env.nodeEnv === 'test' ? 6 : 12;
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, currency } = parseWithSchema(registerSchema, req.body);

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists', 'DUPLICATE_EMAIL');
  }

  const passwordHash = await bcrypt.hash(password, getBcryptRounds());
  const user = await User.create({ name, email, passwordHash, currency });

  const defaultCategories = DEFAULT_CATEGORIES.map((cat) => ({
    ...cat,
    user: user._id,
  }));
  await Category.insertMany(defaultCategories);

  const token = signAuthToken(user._id);

  res.status(201).json({
    success: true,
    message: 'Account created successfully',
    data: {
      token,
      user: user.toSafeJSON(),
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = parseWithSchema(loginSchema, req.body);

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const token = signAuthToken(user._id);

  res.status(200).json({
    success: true,
    message: 'Logged in successfully',
    data: {
      token,
      user: user.toSafeJSON(),
    },
  });
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
    },
  });
});
