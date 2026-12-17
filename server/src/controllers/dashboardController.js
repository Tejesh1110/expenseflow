import Budget from '../models/Budget.js';
import Category from '../models/Category.js';
import Transaction from '../models/Transaction.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getCurrentMonthString, getMonthDateRange } from '../utils/validation.js';
import { enrichBudgetsWithSpending } from './budgetController.js';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonthLabel(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  return `${MONTH_LABELS[month - 1]} ${year}`;
}

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const month = req.query.month || getCurrentMonthString();
  const { start, end } = getMonthDateRange(month);

  const [monthlyTotals, allTimeTotals, recentDocs, monthBudgets] = await Promise.all([
    Transaction.aggregate([
      {
        $match: {
          user: req.user._id,
          date: { $gte: start, $lt: end },
        },
      },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
    Transaction.aggregate([
      {
        $match: {
          user: req.user._id,
        },
      },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
        },
      },
    ]),
    Transaction.find({
      user: req.user._id,
      date: { $gte: start, $lt: end },
    })
      .populate('category', 'name color icon type')
      .sort({ date: -1, createdAt: -1 })
      .limit(5)
      .lean(),
    Budget.find({ user: req.user._id, month }).populate('category', 'name color icon type'),
  ]);

  let totalIncome = 0;
  let totalExpenses = 0;
  let transactionCount = 0;

  for (const row of monthlyTotals) {
    if (row._id === 'income') totalIncome = Number(row.total.toFixed(2));
    if (row._id === 'expense') totalExpenses = Number(row.total.toFixed(2));
    transactionCount += row.count;
  }

  let allTimeIncome = 0;
  let allTimeExpenses = 0;
  for (const row of allTimeTotals) {
    if (row._id === 'income') allTimeIncome = Number(row.total.toFixed(2));
    if (row._id === 'expense') allTimeExpenses = Number(row.total.toFixed(2));
  }

  const budgetProgress = await enrichBudgetsWithSpending(req.user._id, monthBudgets);
  const totalBudgetLimit = Number(
    budgetProgress.reduce((sum, b) => sum + b.limit, 0).toFixed(2)
  );
  const totalBudgetSpent = Number(
    budgetProgress.reduce((sum, b) => sum + b.spent, 0).toFixed(2)
  );
  const overBudgetCount = budgetProgress.filter((b) => b.isOverBudget).length;

  const recentTransactions = recentDocs.map((tx) => ({
    id: tx._id.toString(),
    title: tx.title,
    amount: tx.amount,
    type: tx.type,
    date: tx.date,
    notes: tx.notes,
    isRecurring: tx.isRecurring,
    category: tx.category?._id
      ? {
          id: tx.category._id.toString(),
          name: tx.category.name,
          color: tx.category.color,
          icon: tx.category.icon,
          type: tx.category.type,
        }
      : null,
  }));

  res.status(200).json({
    success: true,
    data: {
      month,
      totalIncome,
      totalExpenses,
      balance: Number((totalIncome - totalExpenses).toFixed(2)),
      overallBalance: Number((allTimeIncome - allTimeExpenses).toFixed(2)),
      transactionCount,
      budgetSummary: {
        totalLimit: totalBudgetLimit,
        totalSpent: totalBudgetSpent,
        overBudgetCount,
        budgetCount: budgetProgress.length,
      },
      budgetProgress,
      recentTransactions,
    },
  });
});

export const getMonthlyStats = asyncHandler(async (req, res) => {
  const anchorMonth = req.query.month || getCurrentMonthString();
  const monthsCount = Math.min(12, Math.max(1, parseInt(req.query.months, 10) || 6));

  const { start: anchorStart, end: anchorEnd } = getMonthDateRange(anchorMonth);
  const windowStart = new Date(
    Date.UTC(anchorStart.getUTCFullYear(), anchorStart.getUTCMonth() - (monthsCount - 1), 1)
  );

  const rows = await Transaction.aggregate([
    {
      $match: {
        user: req.user._id,
        date: { $gte: windowStart, $lt: anchorEnd },
      },
    },
    {
      $group: {
        _id: {
          month: { $dateToString: { format: '%Y-%m', date: '$date', timezone: 'UTC' } },
          type: '$type',
        },
        total: { $sum: '$amount' },
      },
    },
  ]);

  const map = new Map();
  for (const row of rows) {
    const key = row._id.month;
    if (!map.has(key)) {
      map.set(key, { income: 0, expenses: 0 });
    }
    const entry = map.get(key);
    if (row._id.type === 'income') entry.income = Number(row.total.toFixed(2));
    if (row._id.type === 'expense') entry.expenses = Number(row.total.toFixed(2));
  }

  const series = [];
  for (let i = 0; i < monthsCount; i++) {
    const d = new Date(Date.UTC(windowStart.getUTCFullYear(), windowStart.getUTCMonth() + i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const entry = map.get(key) || { income: 0, expenses: 0 };
    series.push({
      month: key,
      label: formatMonthLabel(key),
      income: entry.income,
      expenses: entry.expenses,
      net: Number((entry.income - entry.expenses).toFixed(2)),
    });
  }

  res.status(200).json({
    success: true,
    data: {
      anchorMonth,
      months: monthsCount,
      series,
    },
  });
});

export const getCategoryStats = asyncHandler(async (req, res) => {
  const month = req.query.month || getCurrentMonthString();
  const type = req.query.type || 'expense';

  if (!['income', 'expense'].includes(type)) {
    throw new ApiError(400, 'Type parameter must be income or expense', 'VALIDATION_ERROR');
  }

  const { start, end } = getMonthDateRange(month);

  const [aggregated, categories] = await Promise.all([
    Transaction.aggregate([
      {
        $match: {
          user: req.user._id,
          type,
          date: { $gte: start, $lt: end },
        },
      },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]),
    Category.find({ user: req.user._id, type }).lean(),
  ]);

  const catMap = new Map(categories.map((c) => [c._id.toString(), c]));
  const grandTotal = aggregated.reduce((sum, row) => sum + row.total, 0);

  const items = aggregated.map((row) => {
    const cat = catMap.get(row._id.toString());
    const total = Number(row.total.toFixed(2));
    return {
      categoryId: row._id.toString(),
      name: cat?.name || 'Uncategorized',
      color: cat?.color || '#64748b',
      icon: cat?.icon || 'tag',
      total,
      count: row.count,
      percentage: grandTotal > 0 ? Number(((row.total / grandTotal) * 100).toFixed(1)) : 0,
    };
  });

  res.status(200).json({
    success: true,
    data: {
      month,
      type,
      grandTotal: Number(grandTotal.toFixed(2)),
      items,
    },
  });
});
