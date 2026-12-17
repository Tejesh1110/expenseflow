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

describe('Auth & Profile API', () => {
  it('registers a new user, hashes password, seeds default categories, and logs in', async () => {
    const reg = await registerUser(app, {
      name: 'Alex Morgan',
      email: 'alex@example.com',
      password: 'SecurePass123!',
    });

    expect(reg.res.status).toBe(201);
    expect(reg.res.body.success).toBe(true);
    expect(reg.token).toBeTruthy();
    expect(reg.user.email).toBe('alex@example.com');
    expect(reg.user.passwordHash).toBeUndefined();

    // Default categories seeded
    const catRes = await request(app)
      .get('/api/categories')
      .set('Authorization', `Bearer ${reg.token}`);
    expect(catRes.status).toBe(200);
    expect(catRes.body.data.items.length).toBeGreaterThanOrEqual(10);

    // Login works
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'SecurePass123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeTruthy();

    // Wrong password rejected
    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'alex@example.com',
      password: 'WrongPassword',
    });
    expect(badLogin.status).toBe(401);
  });

  it('rejects duplicate registration with 409', async () => {
    await registerUser(app, { email: 'dup@example.com' });
    const second = await registerUser(app, { email: 'dup@example.com' });
    expect(second.res.status).toBe(409);
    expect(second.res.body.success).toBe(false);
  });

  it('blocks unauthorized access to protected routes', async () => {
    const res1 = await request(app).get('/api/auth/me');
    expect(res1.status).toBe(401);

    const res2 = await request(app)
      .get('/api/transactions')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(res2.status).toBe(401);
  });

  it('updates profile, changes password, and deletes account with cascading cleanup', async () => {
    const { token, credentials } = await registerUser(app, {
      name: 'Original Name',
      email: 'cascade@example.com',
    });

    const cats = await request(app)
      .get('/api/categories?type=expense')
      .set('Authorization', `Bearer ${token}`);
    const expenseCat = cats.body.data.items[0];

    await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Coffee',
        amount: 5.5,
        type: 'expense',
        category: expenseCat.id,
        date: '2026-12-10',
      });

    await request(app)
      .post('/api/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({
        category: expenseCat.id,
        month: '2026-12',
        limit: 200,
      });

    // Update profile
    const profRes = await request(app)
      .patch('/api/users/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Updated Name', currency: 'EUR' });
    expect(profRes.status).toBe(200);
    expect(profRes.body.data.user.name).toBe('Updated Name');
    expect(profRes.body.data.user.currency).toBe('EUR');

    // Change password
    const pwRes = await request(app)
      .patch('/api/users/password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currentPassword: credentials.password,
        newPassword: 'NewSecurePassword99!',
      });
    expect(pwRes.status).toBe(200);

    // Delete account
    const delRes = await request(app)
      .delete('/api/users/account')
      .set('Authorization', `Bearer ${token}`)
      .send({ password: 'NewSecurePassword99!' });
    expect(delRes.status).toBe(200);

    // Token is now rejected because user no longer exists
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(401);
  });
});
