import bcrypt from 'bcryptjs';
import env from '../config/env.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  parseWithSchema,
  updateProfileSchema,
} from '../utils/validation.js';

export const getProfile = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeJSON(),
    },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const updates = parseWithSchema(updateProfileSchema, req.body);

  req.user.name = updates.name;
  if (updates.currency) {
    req.user.currency = updates.currency;
  }

  await req.user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      user: req.user.toSafeJSON(),
    },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = parseWithSchema(changePasswordSchema, req.body);

  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User not found', 'NOT_FOUND');
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect', 'INVALID_PASSWORD');
  }

  if (currentPassword === newPassword) {
    throw new ApiError(
      400,
      'New password must be different from your current password',
      'VALIDATION_ERROR'
    );
  }

  const rounds = env.nodeEnv === 'test' ? 6 : 12;
  user.passwordHash = await bcrypt.hash(newPassword, rounds);
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Password changed successfully',
  });
});

export const deleteAccount = asyncHandler(async (req, res) => {
  const { password } = parseWithSchema(deleteAccountSchema, req.body);

  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User not found', 'NOT_FOUND');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(400, 'Password is incorrect', 'INVALID_PASSWORD');
  }

  const userId = user._id;
  await Promise.all([
    Transaction.deleteMany({ user: userId }),
    Budget.deleteMany({ user: userId }),
    Category.deleteMany({ user: userId }),
  ]);
  await User.findByIdAndDelete(userId);

  res.status(200).json({
    success: true,
    message: 'Account and all associated data deleted successfully',
  });
});
