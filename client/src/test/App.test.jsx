import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import api from '../api/client';
import { budgetApi, categoryApi, transactionApi } from '../api/services';
import { AuthProvider } from '../context/AuthContext';
import { BudgetsPage } from '../pages/BudgetsPage';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { TransactionsPage } from '../pages/TransactionsPage';

vi.mock('../api/client', async () => {
  const actual = await vi.importActual('../api/client');
  return {
    ...actual,
    default: {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  };
});

vi.mock('../api/services', () => ({
  categoryApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  transactionApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  budgetApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  dashboardApi: {
    getSummary: vi.fn(),
    getMonthly: vi.fn(),
    getCategories: vi.fn(),
  },
  userApi: {
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
    changePassword: vi.fn(),
    deleteAccount: vi.fn(),
  },
}));

describe('Frontend Rendering, Interaction, and Protected Routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders LoginPage and validates empty submission', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <LoginPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /please enter both your email and password/i
    );
  });

  it('redirects unauthenticated users from protected /dashboard to /login', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('allows authenticated users to view and add transactions via modal interaction', async () => {
    const user = userEvent.setup();
    // Unsigned but valid-shaped JWT payload with future exp
    const payloadB64 = btoa(JSON.stringify({ sub: 'u1', exp: Math.floor(Date.now() / 1000) + 3600 }));
    localStorage.setItem('expenseflow_token', `header.${payloadB64}.sig`);

    api.get.mockResolvedValueOnce({
      data: {
        data: {
          user: { id: 'u1', name: 'Tejesh', email: 'tejesh@example.com', currency: 'USD' },
        },
      },
    });

    const mockCategories = [
      { id: 'cat-1', name: 'Groceries', type: 'expense', color: '#22c55e', icon: 'shopping-cart' },
      { id: 'cat-2', name: 'Salary', type: 'income', color: '#10b981', icon: 'briefcase' },
    ];

    categoryApi.list.mockResolvedValue(mockCategories);
    transactionApi.list
      .mockResolvedValueOnce({
        items: [
          {
            id: 'tx-1',
            title: 'Fresh Market',
            amount: 45.5,
            type: 'expense',
            category: mockCategories[0],
            date: '2026-12-15T00:00:00.000Z',
            notes: 'Fruits & veggies',
            isRecurring: false,
          },
        ],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        items: [
          {
            id: 'tx-2',
            title: 'Cloud Hosting Bill',
            amount: 29,
            type: 'expense',
            category: mockCategories[0],
            date: '2026-12-16T00:00:00.000Z',
            notes: '',
            isRecurring: true,
          },
          {
            id: 'tx-1',
            title: 'Fresh Market',
            amount: 45.5,
            type: 'expense',
            category: mockCategories[0],
            date: '2026-12-15T00:00:00.000Z',
            notes: 'Fruits & veggies',
            isRecurring: false,
          },
        ],
        pagination: { page: 1, limit: 10, total: 2, totalPages: 1 },
      });

    transactionApi.create.mockResolvedValue({ id: 'tx-2' });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/transactions']}>
          <TransactionsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Fresh Market')).toBeInTheDocument();

    // Open Add Transaction modal
    await user.click(screen.getByRole('button', { name: /add transaction/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/title/i), 'Cloud Hosting Bill');
    await user.type(screen.getByLabelText(/amount/i), '29');

    const submitButtons = screen.getAllByRole('button', { name: /add transaction/i });
    await user.click(submitButtons[submitButtons.length - 1]);

    await waitFor(() => {
      expect(transactionApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Cloud Hosting Bill',
          amount: 29,
          type: 'expense',
          category: 'cat-1',
        })
      );
    });

    expect(await screen.findByText('Cloud Hosting Bill')).toBeInTheDocument();
  });

  it('validates short password on RegisterPage', async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/register']}>
          <RegisterPage />
        </MemoryRouter>
      </AuthProvider>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Test Person');
    await user.type(screen.getByLabelText(/email address/i), 'test@example.com');
    await user.type(screen.getByLabelText(/password/i), '1234');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /password must be at least 8 characters/i
    );
  });

  it('renders BudgetsPage with accessible progress bar and over-budget warning', async () => {
    const payloadB64 = btoa(JSON.stringify({ sub: 'u1', exp: Math.floor(Date.now() / 1000) + 3600 }));
    localStorage.setItem('expenseflow_token', `header.${payloadB64}.sig`);

    api.get.mockResolvedValueOnce({
      data: {
        data: {
          user: { id: 'u1', name: 'Tejesh', email: 'tejesh@example.com', currency: 'USD' },
        },
      },
    });

    budgetApi.list.mockResolvedValue([
      {
        id: 'b1',
        month: '2026-12',
        limit: 200,
        spent: 250,
        remaining: -50,
        percentage: 125,
        isOverBudget: true,
        category: { id: 'c1', name: 'Dining', color: '#f97316', icon: 'utensils', type: 'expense' },
      },
    ]);
    categoryApi.list.mockResolvedValue([
      { id: 'c1', name: 'Dining', color: '#f97316', icon: 'utensils', type: 'expense' },
    ]);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/budgets']}>
          <BudgetsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/over budget warning/i)).toBeInTheDocument();
    const progress = screen.getByRole('progressbar', { name: /dining budget progress/i });
    expect(progress).toHaveAttribute('aria-valuenow', '125');
  });
});
