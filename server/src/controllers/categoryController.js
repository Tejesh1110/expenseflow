import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import Budget from '../models/Budget.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  assertOwnership,
  assertValidObjectId,
  categorySchema,
  parseWithSchema,
  updateCategorySchema,
} from '../utils/validation.js';

export const listCategories = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.type) {
    if (!['income', 'expense'].includes(req.query.type)) {
      throw new ApiError(400, 'Type filter must be income or expense', 'VALIDATION_ERROR');
    }
    filter.type = req.query.type;
  }

  const [categories, stats] = await Promise.all([
    Category.find(filter).sort({ type: 1, isDefault: -1, name: 1 }).lean(),
    Transaction.aggregate([
      { $match: { user: req.user._id } },
      {
        $group: {
          _id: '$category',
          transactionCount: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
        },
      },
    ]),
  ]);

  const statsMap = new Map(
    stats.map((row) => [
      row._id.toString(),
      {
        transactionCount: row.transactionCount,
        totalAmount: Number(row.totalAmount.toFixed(2)),
      },
    ])
  );

  const items = categories.map((cat) => {
    const catStats = statsMap.get(cat._id.toString()) || {
      transactionCount: 0,
      totalAmount: 0,
    };
    return {
      ...cat,
      id: cat._id.toString(),
      transactionCount: catStats.transactionCount,
      totalAmount: catStats.totalAmount,
    };
  });

  res.status(200).json({
    success: true,
    data: { items },
  });
});

export const createCategory = asyncHandler(async (req, res) => {
  const data = parseWithSchema(categorySchema, req.body);

  const existing = await Category.findOne({
    user: req.user._id,
    type: data.type,
    nameLower: data.name.toLowerCase(),
  });
  if (existing) {
    throw new ApiError(409, 'A category with this name and type already exists', 'DUPLICATE_CATEGORY');
  }

  const category = await Category.create({
    ...data,
    user: req.user._id,
    isDefault: false,
  });

  res.status(201).json({
    success: true,
    message: 'Category created successfully',
    data: {
      category: {
        ...category.toObject(),
        id: category._id.toString(),
        transactionCount: 0,
        totalAmount: 0,
      },
    },
  });
});

export const updateCategory = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'category ID');
  const updates = parseWithSchema(updateCategorySchema, req.body);

  const category = await Category.findById(req.params.id);
  assertOwnership(category, req.user._id, 'Category');

  if (updates.name && updates.name.toLowerCase() !== category.nameLower) {
    const duplicate = await Category.findOne({
      user: req.user._id,
      type: category.type,
      nameLower: updates.name.toLowerCase(),
      _id: { $ne: category._id },
    });
    if (duplicate) {
      throw new ApiError(409, 'A category with this name and type already exists', 'DUPLICATE_CATEGORY');
    }
    category.name = updates.name;
  }

  if (updates.color) category.color = updates.color;
  if (updates.icon) category.icon = updates.icon;

  await category.save();

  res.status(200).json({
    success: true,
    message: 'Category updated successfully',
    data: {
      category: {
        ...category.toObject(),
        id: category._id.toString(),
      },
    },
  });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'category ID');

  const category = await Category.findById(req.params.id);
  assertOwnership(category, req.user._id, 'Category');

  const reassignTo = req.query.reassignTo || req.body?.reassignTo;

  const [txCount, budgetCount] = await Promise.all([
    Transaction.countDocuments({ user: req.user._id, category: category._id }),
    Budget.countDocuments({ user: req.user._id, category: category._id }),
  ]);

  if ((txCount > 0 || budgetCount > 0) && !reassignTo) {
    throw new ApiError(
      409,
      `Cannot delete category because it is used by ${txCount} transaction(s) and ${budgetCount} budget(s). Reassign or remove them first.`,
      'CATEGORY_IN_USE',
      { transactionCount: txCount, budgetCount }
    );
  }

  if (reassignTo) {
    assertValidObjectId(reassignTo, 'replacement category ID');
    if (reassignTo === category._id.toString()) {
      throw new ApiError(400, 'Replacement category must be different from the deleted category', 'VALIDATION_ERROR');
    }

    const targetCategory = await Category.findById(reassignTo);
    assertOwnership(targetCategory, req.user._id, 'Replacement category');

    if (targetCategory.type !== category.type) {
      throw new ApiError(
        400,
        `Replacement category must have type "${category.type}"`,
        'CATEGORY_TYPE_MISMATCH'
      );
    }

    if (txCount > 0) {
      await Transaction.updateMany(
        { user: req.user._id, category: category._id },
        { $set: { category: targetCategory._id } }
      );
    }

    if (budgetCount > 0) {
      const oldBudgets = await Budget.find({ user: req.user._id, category: category._id });
      for (const oldBudget of oldBudgets) {
        const existingTargetBudget = await Budget.findOne({
          user: req.user._id,
          category: targetCategory._id,
          month: oldBudget.month,
        });
        if (existingTargetBudget) {
          await Budget.findByIdAndDelete(oldBudget._id);
        } else {
          oldBudget.category = targetCategory._id;
          await oldBudget.save();
        }
      }
    }
  }

  await Category.findByIdAndDelete(category._id);

  res.status(200).json({
    success: true,
    message: 'Category deleted successfully',
  });
});
