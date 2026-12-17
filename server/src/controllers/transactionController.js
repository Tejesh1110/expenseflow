import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  assertOwnership,
  assertValidObjectId,
  escapeRegex,
  parseWithSchema,
  transactionSchema,
  updateTransactionSchema,
} from '../utils/validation.js';

const SORT_OPTIONS = {
  date_desc: { date: -1, createdAt: -1 },
  date_asc: { date: 1, createdAt: 1 },
  amount_desc: { amount: -1, date: -1 },
  amount_asc: { amount: 1, date: -1 },
};

async function resolveUserCategory(categoryId, userId, expectedType) {
  assertValidObjectId(categoryId, 'category ID');
  const category = await Category.findById(categoryId);
  assertOwnership(category, userId, 'Category');
  if (category.type !== expectedType) {
    throw new ApiError(
      400,
      `Selected category "${category.name}" is for ${category.type}, not ${expectedType}`,
      'CATEGORY_TYPE_MISMATCH'
    );
  }
  return category;
}

function serializeTransaction(tx) {
  const obj = typeof tx.toObject === 'function' ? tx.toObject() : tx;
  return {
    id: obj._id.toString(),
    title: obj.title,
    amount: obj.amount,
    type: obj.type,
    category: obj.category?._id
      ? {
          id: obj.category._id.toString(),
          name: obj.category.name,
          color: obj.category.color,
          icon: obj.category.icon,
          type: obj.category.type,
        }
      : obj.category,
    date: obj.date,
    notes: obj.notes,
    isRecurring: obj.isRecurring,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
}

export const listTransactions = asyncHandler(async (req, res) => {
  const {
    type,
    category,
    startDate,
    endDate,
    search,
    sort = 'date_desc',
    page = '1',
    limit = '10',
  } = req.query;

  const filter = { user: req.user._id };

  if (type) {
    if (!['income', 'expense'].includes(type)) {
      throw new ApiError(400, 'Type filter must be income or expense', 'VALIDATION_ERROR');
    }
    filter.type = type;
  }

  if (category) {
    assertValidObjectId(category, 'category ID');
    filter.category = category;
  }

  if (startDate || endDate) {
    filter.date = {};
    if (startDate) {
      const start = new Date(startDate);
      if (Number.isNaN(start.getTime())) {
        throw new ApiError(400, 'Invalid startDate parameter', 'VALIDATION_ERROR');
      }
      filter.date.$gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      if (Number.isNaN(end.getTime())) {
        throw new ApiError(400, 'Invalid endDate parameter', 'VALIDATION_ERROR');
      }
      // Include the entire end calendar day if YYYY-MM-DD was provided
      if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
        end.setUTCHours(23, 59, 59, 999);
      }
      filter.date.$lte = end;
    }
  }

  if (search && search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: pattern }, { notes: pattern }];
  }

  const sortSpec = SORT_OPTIONS[sort] || SORT_OPTIONS.date_desc;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Transaction.find(filter)
      .populate('category', 'name color icon type')
      .sort(sortSpec)
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Transaction.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      items: items.map(serializeTransaction),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    },
  });
});

export const getTransaction = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'transaction ID');

  const transaction = await Transaction.findById(req.params.id).populate(
    'category',
    'name color icon type'
  );
  assertOwnership(transaction, req.user._id, 'Transaction');

  res.status(200).json({
    success: true,
    data: {
      transaction: serializeTransaction(transaction),
    },
  });
});

export const createTransaction = asyncHandler(async (req, res) => {
  const data = parseWithSchema(transactionSchema, req.body);
  await resolveUserCategory(data.category, req.user._id, data.type);

  const transaction = await Transaction.create({
    ...data,
    amount: Number(data.amount.toFixed(2)),
    user: req.user._id,
  });

  await transaction.populate('category', 'name color icon type');

  res.status(201).json({
    success: true,
    message: 'Transaction created successfully',
    data: {
      transaction: serializeTransaction(transaction),
    },
  });
});

export const updateTransaction = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'transaction ID');
  const updates = parseWithSchema(updateTransactionSchema, req.body);

  const transaction = await Transaction.findById(req.params.id);
  assertOwnership(transaction, req.user._id, 'Transaction');

  const effectiveType = updates.type ?? transaction.type;
  const effectiveCategory = updates.category ?? transaction.category.toString();
  await resolveUserCategory(effectiveCategory, req.user._id, effectiveType);

  if (updates.title !== undefined) transaction.title = updates.title;
  if (updates.amount !== undefined) transaction.amount = Number(updates.amount.toFixed(2));
  if (updates.type !== undefined) transaction.type = updates.type;
  if (updates.category !== undefined) transaction.category = updates.category;
  if (updates.date !== undefined) transaction.date = updates.date;
  if (updates.notes !== undefined) transaction.notes = updates.notes;
  if (updates.isRecurring !== undefined) transaction.isRecurring = updates.isRecurring;

  await transaction.save();
  await transaction.populate('category', 'name color icon type');

  res.status(200).json({
    success: true,
    message: 'Transaction updated successfully',
    data: {
      transaction: serializeTransaction(transaction),
    },
  });
});

export const deleteTransaction = asyncHandler(async (req, res) => {
  assertValidObjectId(req.params.id, 'transaction ID');

  const transaction = await Transaction.findById(req.params.id);
  assertOwnership(transaction, req.user._id, 'Transaction');

  await Transaction.findByIdAndDelete(transaction._id);

  res.status(200).json({
    success: true,
    message: 'Transaction deleted successfully',
  });
});
