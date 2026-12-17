import Budget from '../models/Budget.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  assertOwnership,
  assertValidObjectId,
  budgetSchema,
  getMonthDateRange,
  MONTH_REGEX,
  parseWithSchema,
  updateBudgetSchema,
} from '../utils/validation.js';

/**
 * Computes spent, remaining, percentage, and over-budget status for a list of budgets
 * from actual expense transactions in MongoDB.
 */
export async function enrichBudgetsWithSpending(userId, budgets) {
  if (!budgets.length) return [];

  const months = [...new Set(budgets.map((b) => b.month))];
  const monthBounds = months.map((m) => getMonthDateRange(m));
  const minStart = new Date(Math.min(...monthBounds.map((b) => b.start.getTime())));
  const maxEnd = new Date(Math.max(...monthBounds.map((b) => b.end.getTime())));

  const spendingRows = await Transaction.aggregate([
    {
      $match: {
        user: userId,
        type: 'expense',
        date: { $gte: minStart, $lt: maxEnd },
      },
    },
    {
      $group: {
        _id: {
          category: '$category',
          month: { $dateToString: { format: '%Y-%m', date: '$date', timezone: 'UTC' } },
        },
        spent: { $sum: '$amount' },
      },
    },
  ]);

  const spentMap = new Map(
    spendingRows.map((row) => [
      `${row._id.category.toString()}:${row._id.month}`,
      Number(row.spent.toFixed(2)),
    ])
  );

  return budgets.map((b) => {
    const obj = typeof b.toObject === 'function' ? b.toObject() : b;
    const categoryId = obj.category?._id ? obj.category._id.toString() : obj.category.toString();
    const spent = spentMap.get(`${categoryId}:${obj.month}`) || 0;
    const limit = Number(obj.limit.toFixed(2));
    const remaining = Number((limit - spent).toFixed(2));
    const percentage = limit > 0 ? Number(((spent / limit) * 100).toFixed(1)) : 0;

    return {
      id: obj._id.toString(),
      month: obj.month,
      limit,
      spent,
      remaining,
      percentage,
      isOverBudget: spent > limit,
      category: obj.category?._id
        ? {
            id: obj.category._id.toString(),
            name: obj.category.name,
            color: obj.category.color,
            icon: obj.category.icon,
            type: obj.category.type,
          }
        : obj.category,
      createdAt: obj.createdAt,
      updatedAt: obj.updatedAt,
    };
  });
}

async function resolveExpenseCategory(categoryId, userId) {
  assertValidObjectId(categoryId, 'category ID');
  const category = await Category.findById(categoryId);
  assertOwnership(category, userId, 'Category');
  if (category.type !== 'expense') {
    throw new ApiError(400, 'Budgets can only be set for expense categories', 'VALIDATION_ERROR');
  }
  return category;
}

export const listBudgets = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.month) {
    if (!MONTH_REGEX.test(req.query.month)) {
      throw new ApiError(400, 'Month filter must be in YYYY-MM format', 'VALIDATION_ERROR');
    }
    filter.month = req.query.month;
  }

  const budgets = await Budget.find(filter)
    .populate('category', 'name color icon type')
    .sort({ month: -1, createdAt: -1 });

  const items = await enrichBudgetsWithSpending(req.user._id, budgets);

  res.status(200).json({
    success: true,
    data: { items },
  });
});

export const createBudget = asyncHandler(async (req, res) => {
  const { category, month, limit } = parseWithSchema(budgetSchema, req.body);
  await resolveExpenseCategory(category, req.user._id);

  const duplicate = await Budget.findOne({
    user: req.user._id,
    category,
    month,
  });
  if (duplicate) {
    throw new ApiError(409, 'A budget for this category and month already exists', 'DUPLICATE_BUDGET');
  }

  const budget = await Budget.create({
    user: req.user._id,
    category,
    month,
    limit: Number(limit.toFixed(2)),
  });

  await budget.populate('category', 'name color icon type');
  const [enriched] = await enrichBudgetsWithSpending(req.user._id, [budget]);

  res.status(201).json({
    success: true,
    message: 'Budget created successfully',
    data: { budget: enriched },
  });
});

export const updateBudget = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'budget ID');
  const updates = parseWithSchema(updateBudgetSchema, req.body);

  const budget = await Budget.findById(req.params.id);
  assertOwnership(budget, req.user._id, 'Budget');

  const nextCategory = updates.category ?? budget.category.toString();
  const nextMonth = updates.month ?? budget.month;

  if (updates.category) {
    await resolveExpenseCategory(updates.category, req.user._id);
  }

  if (updates.category || updates.month) {
    const duplicate = await Budget.findOne({
      user: req.user._id,
      category: nextCategory,
      month: nextMonth,
      _id: { $ne: budget._id },
    });
    if (duplicate) {
      throw new ApiError(
        409,
        'A budget for this category and month already exists',
        'DUPLICATE_BUDGET'
      );
    }
  }

  if (updates.category !== undefined) budget.category = updates.category;
  if (updates.month !== undefined) budget.month = updates.month;
  if (updates.limit !== undefined) budget.limit = Number(updates.limit.toFixed(2));

  await budget.save();
  await budget.populate('category', 'name color icon type');
  const [enriched] = await enrichBudgetsWithSpending(req.user._id, [budget]);

  res.status(200).json({
    success: true,
    message: 'Budget updated successfully',
    data: { budget: enriched },
  });
});

export const deleteBudget = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'budget ID');

  const budget = await Budget.findById(req.params.id);
  assertOwnership(budget, req.user._id, 'Budget');

  await Budget.findByIdAndDelete(budget._id);

  res.status(200).json({
    success: true,
    message: 'Budget deleted successfully',
  });
});
