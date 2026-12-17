import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearTestDB, registerUser, setupTestDB, teardownTestDB } from './helpers.js';

let app;

beforeAll(async () => {
  app = await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await teardownTestDB();
});

describe('Budgets & Dashboard API', () => {
  it('prevents duplicate budgets for the same user, category, and month', async () => {
    const { token } = await registerUser(app);
    const cats = await request(app)
      .get('/api/categories?type=expense')
      .set('Authorization', `Bearer ${token}`);
    const diningCat = cats.body.data.items.find((c) => c.name === 'Dining');

    const first = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: diningCat.id, month: '2026-12', limit: 300 });
    expect(first.status).toBe(201);

    const duplicate = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: diningCat.id, month: '2026-12', limit: 450 });
    expect(duplicate.status).toBe(409);

    // Different month is allowed
    const nextMonth = await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: diningCat.id, month: '2027-01', limit: 450 });
    expect(nextMonth.status).toBe(201);
  });

  it('computes accurate dashboard summary, monthly trends, category totals, and budget status', async () => {
    const { token } = await registerUser(app);
    const catsRes = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${token}`);
    const cats = catsRes.body.data.items;

    const salaryCat = cats.find((c) => c.name === 'Salary');
    const groceriesCat = cats.find((c) => c.name === 'Groceries');
    const diningCat = cats.find((c) => c.name === 'Dining');

    // Create budget for Groceries: 200 in 2026-12
    await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ category: groceriesCat.id, month: '2026-12', limit: 200 });

    // Create transactions in 2026-12 (Groceries overspent at 250, Dining at 50, Salary at 1000)
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Salary',
        amount: 1000,
        type: 'income',
        category: salaryCat.id,
        date: '2026-12-01',
      });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Supermarket',
        amount: 250,
        type: 'expense',
        category: groceriesCat.id,
        date: '2026-12-04',
      });

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Dinner',
        amount: 50,
        type: 'expense',
        category: diningCat.id,
        date: '2026-12-08',
      });

    // Previous month transaction (2026-11) should not inflate 2026-12 summary
    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Nov Expense',
        amount: 100,
        type: 'expense',
        category: diningCat.id,
        date: '2026-11-15',
      });

    const summaryRes = await request(app)
      .get('/api/dashboard/summary?month=2026-12')
      .set('Authorization', `Bearer ${token}`);
    expect(summaryRes.status).toBe(200);
    const summary = summaryRes.body.data;
    expect(summary.totalIncome).toBe(1000);
    expect(summary.totalExpenses).toBe(300);
    expect(summary.balance).toBe(700);
    expect(summary.overallBalance).toBe(600);
    expect(summary.budgetProgress).toHaveLength(1);
    expect(summary.budgetProgress[0].spent).toBe(250);
    expect(summary.budgetProgress[0].remaining).toBe(-50);
    expect(summary.budgetProgress[0].isOverBudget).toBe(true);

    const monthlyRes = await request(app)
      .get('/api/dashboard/monthly?month=2026-12&months=3')
      .set('Authorization', `Bearer ${token}`);
    expect(monthlyRes.status).toBe(200);
    const series = monthlyRes.body.data.series;
    expect(series).toHaveLength(3);
    expect(series[1]).toMatchObject({ month: '2026-11', income: 0, expenses: 100 });
    expect(series[2]).toMatchObject({ month: '2026-12', income: 1000, expenses: 300 });

    const catStatsRes = await request(app)
      .get('/api/dashboard/categories?month=2026-12&type=expense')
      .set('Authorization', `Bearer ${token}`);
    expect(catStatsRes.status).toBe(200);
    expect(catStatsRes.body.data.grandTotal).toBe(300);
    expect(catStatsRes.body.data.items[0].name).toBe('Groceries');
    expect(catStatsRes.body.data.items[0].total).toBe(250);
  });
});
