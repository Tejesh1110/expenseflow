import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from './config/db.js';
import Budget from './models/Budget.js';
import Category from './models/Category.js';
import Transaction from './models/Transaction.js';
import User from './models/User.js';
import { DEFAULT_CATEGORIES } from './utils/defaultCategories.js';
import { getCurrentMonthString } from './utils/validation.js';

async function seed() {
  await connectDB();

  const demoEmail = 'demo@expenseflow.local';
  const existing = await User.findOne({ email: demoEmail });
  if (existing) {
    await Promise.all([
      Transaction.deleteMany({ user: existing._id }),
      Budget.deleteMany({ user: existing._id }),
      Category.deleteMany({ user: existing._id }),
      User.findByIdAndDelete(existing._id),
    ]);
  }

  const passwordHash = await bcrypt.hash('DemoPass123!', 12);
  const user = await User.create({
    name: 'Demo User',
    email: demoEmail,
    passwordHash,
    currency: 'USD',
  });

  const categories = await Category.insertMany(
    DEFAULT_CATEGORIES.map((c) => ({ ...c, user: user._id }))
  );

  const byName = (name) => categories.find((c) => c.name === name);
  const currentMonth = getCurrentMonthString();
  const [year, month] = currentMonth.split('-').map(Number);

  const prevDate = (monthsBack, day) =>
    new Date(Date.UTC(year, month - 1 - monthsBack, day, 12, 0, 0));

  await Transaction.insertMany([
    {
      user: user._id,
      title: 'Monthly Salary',
      amount: 4500,
      type: 'income',
      category: byName('Salary')._id,
      date: prevDate(0, 1),
      notes: 'Primary employment paycheck',
      isRecurring: true,
    },
    {
      user: user._id,
      title: 'UI Consulting Project',
      amount: 850,
      type: 'income',
      category: byName('Freelance')._id,
      date: prevDate(0, 6),
      notes: 'Client milestone delivery',
    },
    {
      user: user._id,
      title: 'Apartment Rent',
      amount: 1450,
      type: 'expense',
      category: byName('Housing')._id,
      date: prevDate(0, 2),
      isRecurring: true,
    },
    {
      user: user._id,
      title: 'Weekly Supermarket Run',
      amount: 240,
      type: 'expense',
      category: byName('Groceries')._id,
      date: prevDate(0, 5),
    },
    {
      user: user._id,
      title: 'Organic Market & Pantry',
      amount: 185,
      type: 'expense',
      category: byName('Groceries')._id,
      date: prevDate(0, 11),
    },
    {
      user: user._id,
      title: 'Team Lunch & Coffee',
      amount: 64.5,
      type: 'expense',
      category: byName('Dining')._id,
      date: prevDate(0, 9),
    },
    {
      user: user._id,
      title: 'Electricity & Fiber Internet',
      amount: 132,
      type: 'expense',
      category: byName('Utilities')._id,
      date: prevDate(0, 7),
      isRecurring: true,
    },
    {
      user: user._id,
      title: 'Previous Month Salary',
      amount: 4500,
      type: 'income',
      category: byName('Salary')._id,
      date: prevDate(1, 1),
      isRecurring: true,
    },
    {
      user: user._id,
      title: 'Previous Month Rent',
      amount: 1450,
      type: 'expense',
      category: byName('Housing')._id,
      date: prevDate(1, 2),
      isRecurring: true,
    },
    {
      user: user._id,
      title: 'Previous Month Groceries',
      amount: 390,
      type: 'expense',
      category: byName('Groceries')._id,
      date: prevDate(1, 14),
    },
  ]);

  await Budget.insertMany([
    {
      user: user._id,
      category: byName('Groceries')._id,
      month: currentMonth,
      limit: 400,
    },
    {
      user: user._id,
      category: byName('Dining')._id,
      month: currentMonth,
      limit: 200,
    },
    {
      user: user._id,
      category: byName('Housing')._id,
      month: currentMonth,
      limit: 1500,
    },
  ]);

  console.log('Seed completed. Demo credentials: demo@expenseflow.local / DemoPass123!');
  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});
