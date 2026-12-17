import mongoose from 'mongoose';
import { z } from 'zod';
import { ApiError } from './ApiError.js';

export const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

/**
 * Validates that a string is a valid MongoDB ObjectId.
 */
export function assertValidObjectId(id, label = 'ID') {
  if (!mongoose.isValidObjectId(id)) {
    throw new ApiError(400, `Invalid ${label}`, 'INVALID_OBJECT_ID');
  }
}

/**
 * Verifies a fetched document exists and belongs to the authenticated user.
 */
export function assertOwnership(doc, userId, resourceName = 'Resource') {
  if (!doc) {
    throw new ApiError(404, `${resourceName} not found`, 'NOT_FOUND');
  }
  if (doc.user.toString() !== userId.toString()) {
    throw new ApiError(403, `You do not have permission to access this ${resourceName.toLowerCase()}`, 'FORBIDDEN');
  }
}

/**
 * Escapes special RegExp characters to prevent ReDoS or query injection.
 */
export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parses request payload with a Zod schema and throws ApiError on validation failure.
 */
export function parseWithSchema(schema, payload) {
  const result = schema.safeParse(payload);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    throw new ApiError(400, details[0]?.message || 'Validation failed', 'VALIDATION_ERROR', details);
  }
  return result.data;
}

/**
 * Computes UTC start/end Date bounds for a YYYY-MM month string.
 */
export function getMonthDateRange(monthStr) {
  if (!MONTH_REGEX.test(monthStr)) {
    throw new ApiError(400, 'Month must be in YYYY-MM format', 'VALIDATION_ERROR');
  }
  const [year, month] = monthStr.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
  return { start, end };
}

/**
 * Returns the current UTC month in YYYY-MM format.
 */
export function getCurrentMonthString() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must not exceed 80 characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Please enter a valid email address')
    .toLowerCase(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password must not exceed 100 characters'),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']).optional().default('USD'),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email('Please enter a valid email address')
    .toLowerCase(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must not exceed 80 characters'),
  currency: z.enum(['USD', 'INR', 'EUR', 'GBP']).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z
    .string({ required_error: 'Current password is required' })
    .min(1, 'Current password is required'),
  newPassword: z
    .string({ required_error: 'New password is required' })
    .min(8, 'New password must be at least 8 characters')
    .max(100, 'New password must not exceed 100 characters'),
});

export const deleteAccountSchema = z.object({
  password: z
    .string({ required_error: 'Password is required to confirm account deletion' })
    .min(1, 'Password is required to confirm account deletion'),
});

export const categorySchema = z.object({
  name: z
    .string({ required_error: 'Category name is required' })
    .trim()
    .min(1, 'Category name is required')
    .max(50, 'Category name must not exceed 50 characters'),
  type: z.enum(['income', 'expense'], {
    required_error: 'Type must be income or expense',
  }),
  color: z
    .string()
    .regex(HEX_COLOR_REGEX, 'Color must be a valid hex code (e.g. #6366f1)')
    .optional()
    .default('#6366f1'),
  icon: z
    .string()
    .trim()
    .min(1)
    .max(30)
    .optional()
    .default('tag'),
});

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Category name cannot be empty')
      .max(50, 'Category name must not exceed 50 characters')
      .optional(),
    color: z
      .string()
      .regex(HEX_COLOR_REGEX, 'Color must be a valid hex code (e.g. #6366f1)')
      .optional(),
    icon: z.string().trim().min(1).max(30).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

export const transactionSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(1, 'Title is required')
    .max(120, 'Title must not exceed 120 characters'),
  amount: z.coerce
    .number({ invalid_type_error: 'Amount must be a valid number' })
    .finite('Amount must be finite')
    .positive('Amount must be greater than 0'),
  type: z.enum(['income', 'expense'], {
    required_error: 'Type must be income or expense',
  }),
  category: z.string({ required_error: 'Category is required' }).min(1, 'Category is required'),
  date: z.coerce.date({ invalid_type_error: 'Please enter a valid date' }),
  notes: z.string().trim().max(500, 'Notes must not exceed 500 characters').optional().default(''),
  isRecurring: z.boolean().optional().default(false),
});

export const updateTransactionSchema = z
  .object({
    title: z.string().trim().min(1, 'Title cannot be empty').max(120).optional(),
    amount: z.coerce
      .number({ invalid_type_error: 'Amount must be a valid number' })
      .finite('Amount must be finite')
      .positive('Amount must be greater than 0')
      .optional(),
    type: z.enum(['income', 'expense']).optional(),
    category: z.string().min(1).optional(),
    date: z.coerce.date({ invalid_type_error: 'Please enter a valid date' }).optional(),
    notes: z.string().trim().max(500).optional(),
    isRecurring: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

export const budgetSchema = z.object({
  category: z.string({ required_error: 'Category is required' }).min(1, 'Category is required'),
  month: z
    .string({ required_error: 'Month is required' })
    .regex(MONTH_REGEX, 'Month must be in YYYY-MM format'),
  limit: z.coerce
    .number({ invalid_type_error: 'Budget limit must be a valid number' })
    .finite('Budget limit must be finite')
    .positive('Budget limit must be greater than 0'),
});

export const updateBudgetSchema = z
  .object({
    limit: z.coerce
      .number({ invalid_type_error: 'Budget limit must be a valid number' })
      .finite('Budget limit must be finite')
      .positive('Budget limit must be greater than 0')
      .optional(),
    month: z.string().regex(MONTH_REGEX, 'Month must be in YYYY-MM format').optional(),
    category: z.string().min(1).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });
