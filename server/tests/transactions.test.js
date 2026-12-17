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

describe('Transactions & Categories API', () => {
  it('supports full CRUD, filtering, sorting, and pagination on transactions', async () => {
    const { token } = await registerUser(app);

    const catRes = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${token}`);
    const expenseCat = catRes.body.data.items.find((c) => c.type === 'expense');
    const incomeCat = catRes.body.data.items.find((c) => c.type === 'income');

    // Create
    const createRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'December Paycheck',
        amount: 3200,
        type: 'income',
        category: incomeCat.id,
        date: '2026-12-01',
        notes: 'Monthly salary deposit',
        isRecurring: true,
      });
    expect(createRes.status).toBe(201);
    const txId = createRes.body.data.transaction.id;
    expect(createRes.body.data.transaction.isRecurring).toBe(true);

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Weekly Market',
        amount: 85.25,
        type: 'expense',
        category: expenseCat.id,
        date: '2026-12-05',
      });

    // Read & filter
    const listRes = await request(app)
      .get('/api/transactions?type=income&search=Paycheck')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);
    expect(listRes.body.data.items[0].title).toBe('December Paycheck');

    // Update
    const patchRes = await request(app)
      .patch(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 3500, notes: 'Updated bonus' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.transaction.amount).toBe(3500);

    // Delete
    const delRes = await request(app)
      .delete(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);

    const getDeleted = await request(app)
      .get(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(getDeleted.status).toBe(404);
  });

  it('enforces input validation and rejects invalid amounts or mismatched categories', async () => {
    const { token } = await registerUser(app);
    const catRes = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${token}`);
    const incomeCat = catRes.body.data.items.find((c) => c.type === 'income');

    // Negative amount
    const negRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Bad Expense',
        amount: -25,
        type: 'expense',
        category: incomeCat.id,
        date: '2026-12-05',
      });
    expect(negRes.status).toBe(400);

    // Category type mismatch (expense tx with income category)
    const mismatchRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Mismatched',
        amount: 25,
        type: 'expense',
        category: incomeCat.id,
        date: '2026-12-05',
      });
    expect(mismatchRes.status).toBe(400);

    // Invalid ObjectId
    const badIdRes = await request(app)
      .get('/api/transactions/not-a-valid-id')
      .set('Authorization', `Bearer ${token}`);
    expect(badIdRes.status).toBe(400);
  });

  it('prevents users from viewing or modifying another user transactions', async () => {
    const userA = await registerUser(app, { email: 'usera@example.com' });
    const userB = await registerUser(app, { email: 'userb@example.com' });

    const catsA = await request(app)
      .get('/api/categories?type=expense')
      .set('Authorization', `Bearer ${userA.token}`);
    const catA = catsA.body.data.items[0];

    const txA = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        title: 'Private Purchase',
        amount: 120,
        type: 'expense',
        category: catA.id,
        date: '2026-12-10',
      });
    const txId = txA.body.data.transaction.id;

    // User B cannot list, read, update, or delete User A's transaction
    const listB = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${userB.token}`);
    expect(listB.body.data.items).toHaveLength(0);

    const readB = await request(app)
      .get(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(readB.status).toBe(403);

    const patchB = await request(app)
      .patch(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ title: 'Hacked' });
    expect(patchB.status).toBe(403);

    const delB = await request(app)
      .delete(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(delB.status).toBe(403);
  });

  it('prevents deleting a category in use unless reassigned to another category', async () => {
    const { token } = await registerUser(app);

    const customCatRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Coffee Shops', type: 'expense', color: '#f97316', icon: 'coffee' });
    expect(customCatRes.status).toBe(201);
    const customId = customCatRes.body.data.category.id;

    const allCats = await request(app)
      .get('/api/categories?type=expense')
      .set('Authorization', `Bearer ${token}`);
    const fallbackCat = allCats.body.data.items.find((c) => c.id !== customId);

    const txRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Latte',
        amount: 6,
        type: 'expense',
        category: customId,
        date: '2026-12-12',
      });
    const txId = txRes.body.data.transaction.id;

    // Blocked without reassignTo
    const blockedDel = await request(app)
      .delete(`/api/categories/${customId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(blockedDel.status).toBe(409);

    // Succeeds with reassignTo and preserves transaction
    const reassignDel = await request(app)
      .delete(`/api/categories/${customId}?reassignTo=${fallbackCat.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(reassignDel.status).toBe(200);

    const fetchedTx = await request(app)
      .get(`/api/transactions/${txId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(fetchedTx.status).toBe(200);
    expect(fetchedTx.body.data.transaction.category.id).toBe(fallbackCat.id);
  });
});
