import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowUpRight,
  PiggyBank,
  Plus,
  Receipt,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { categoryApi, dashboardApi, transactionApi } from '../api/services';
import { CategoryBadge } from '../components/CategoryBadge';
import { EmptyState } from '../components/EmptyState';
import { StatusAlert } from '../components/StatusAlert';
import { TransactionModal } from '../components/TransactionModal';
import { useAuth } from '../context/AuthContext';
import {
  formatCurrency,
  formatDate,
  formatMonthName,
  getCurrentMonth,
  getErrorMessage,
} from '../utils/format';

export function DashboardPage() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [month, setMonth] = useState(getCurrentMonth());
  const [summary, setSummary] = useState(null);
  const [monthlySeries, setMonthlySeries] = useState([]);
  const [categoryStats, setCategoryStats] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [txModalOpen, setTxModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [summaryRes, monthlyRes, categoriesRes, allCategories] = await Promise.all([
        dashboardApi.getSummary(month),
        dashboardApi.getMonthly(month, 6),
        dashboardApi.getCategories(month, 'expense'),
        categoryApi.list(),
      ]);
      setSummary(summaryRes);
      setMonthlySeries(monthlyRes.series || []);
      setCategoryStats(categoriesRes.items || []);
      setCategories(allCategories || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleAddTransaction(payload) {
    await transactionApi.create(payload);
    await loadDashboard();
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Financial Dashboard</h1>
          <p className="page-subtitle">
            Overview for {formatMonthName(month)}
          </p>
        </div>

        <div className="page-actions">
          <div className="inline-field">
            <label htmlFor="dashboard-month" className="sr-only">
              Filter by month
            </label>
            <input
              id="dashboard-month"
              type="month"
              className="form-input"
              value={month}
              onChange={(e) => setMonth(e.target.value || getCurrentMonth())}
            />
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setTxModalOpen(true)}
          >
            <Plus size={18} aria-hidden="true" />
            <span>Add Transaction</span>
          </button>
        </div>
      </div>

      <StatusAlert type="error" message={error} onDismiss={() => setError('')} />

      {loading ? (
        <div className="loading-panel" role="status">
          <div className="spinner" />
          <span>Loading financial overview...</span>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <section className="stats-grid" aria-label="Monthly summary metrics">
            <article className="stat-card">
              <div className="stat-header">
                <span className="stat-label">Total Income</span>
                <span className="stat-icon income">
                  <ArrowUpRight size={18} aria-hidden="true" />
                </span>
              </div>
              <p className="stat-value income">
                {formatCurrency(summary?.totalIncome ?? 0, currency)}
              </p>
              <span className="stat-hint">Recorded in {formatMonthName(month)}</span>
            </article>

            <article className="stat-card">
              <div className="stat-header">
                <span className="stat-label">Total Expenses</span>
                <span className="stat-icon expense">
                  <ArrowDownRight size={18} aria-hidden="true" />
                </span>
              </div>
              <p className="stat-value expense">
                {formatCurrency(summary?.totalExpenses ?? 0, currency)}
              </p>
              <span className="stat-hint">
                {summary?.transactionCount ?? 0} transaction(s) this month
              </span>
            </article>

            <article className="stat-card">
              <div className="stat-header">
                <span className="stat-label">Monthly Net Balance</span>
                <span className="stat-icon balance">
                  <Wallet size={18} aria-hidden="true" />
                </span>
              </div>
              <p
                className={`stat-value ${
                  (summary?.balance ?? 0) >= 0 ? 'positive' : 'negative'
                }`}
              >
                {formatCurrency(summary?.balance ?? 0, currency)}
              </p>
              <span className="stat-hint">
                All-time balance: {formatCurrency(summary?.overallBalance ?? 0, currency)}
              </span>
            </article>

            <article className="stat-card">
              <div className="stat-header">
                <span className="stat-label">Budget Status</span>
                <span className="stat-icon budget">
                  <PiggyBank size={18} aria-hidden="true" />
                </span>
              </div>
              <p className="stat-value">
                {summary?.budgetSummary?.budgetCount
                  ? `${formatCurrency(summary.budgetSummary.totalSpent, currency)} / ${formatCurrency(
                      summary.budgetSummary.totalLimit,
                      currency
                    )}`
                  : 'No budgets'}
              </p>
              <span className="stat-hint">
                {summary?.budgetSummary?.overBudgetCount > 0
                  ? `${summary.budgetSummary.overBudgetCount} category over budget`
                  : summary?.budgetSummary?.budgetCount
                  ? 'All budgets on track'
                  : 'Set monthly limits in Budgets'}
              </span>
            </article>
          </section>

          {/* Charts */}
          <section className="charts-grid" aria-label="Spending charts">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Monthly Income vs Expenses</h2>
                <span className="card-subtitle">Last 6 months</span>
              </div>
              {monthlySeries.every((m) => m.income === 0 && m.expenses === 0) ? (
                <EmptyState
                  icon={TrendingUp}
                  title="No monthly trend data yet"
                  description="Add income and expense transactions to visualize your monthly cash flow."
                />
              ) : (
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={monthlySeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip formatter={(value) => formatCurrency(value, currency)} />
                      <Legend />
                      <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Category-wise Expenses</h2>
                <span className="card-subtitle">{formatMonthName(month)}</span>
              </div>
              {categoryStats.length === 0 ? (
                <EmptyState
                  icon={Receipt}
                  title="No expenses recorded this month"
                  description="Expense breakdown by category will appear once you add an expense."
                />
              ) : (
                <div className="category-chart-wrap">
                  <div className="chart-container chart-pie">
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie
                          data={categoryStats}
                          dataKey="total"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={88}
                          paddingAngle={2}
                        >
                          {categoryStats.map((entry) => (
                            <Cell key={entry.categoryId} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value) => formatCurrency(value, currency)} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="category-breakdown-list">
                    {categoryStats.map((item) => (
                      <li key={item.categoryId} className="category-breakdown-item">
                        <span className="breakdown-label">
                          <span
                            className="color-dot"
                            style={{ backgroundColor: item.color }}
                            aria-hidden="true"
                          />
                          <span>{item.name}</span>
                        </span>
                        <span className="breakdown-values">
                          <strong>{formatCurrency(item.total, currency)}</strong>
                          <span className="muted"> ({item.percentage}%)</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>

          {/* Budget Progress & Recent Transactions */}
          <section className="dashboard-bottom-grid">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Budget Progress</h2>
                <Link to="/budgets" className="text-link">
                  Manage budgets
                </Link>
              </div>
              {!summary?.budgetProgress?.length ? (
                <EmptyState
                  icon={PiggyBank}
                  title="No budgets for this month"
                  description="Create monthly category limits to track spending before it exceeds your goal."
                  action={
                    <Link to="/budgets" className="btn btn-secondary">
                      Set a Budget
                    </Link>
                  }
                />
              ) : (
                <div className="budget-mini-list">
                  {summary.budgetProgress.map((b) => {
                    const clampedPct = Math.min(100, b.percentage);
                    return (
                      <div key={b.id} className="budget-mini-item">
                        <div className="budget-mini-top">
                          <CategoryBadge category={b.category} />
                          <span className={`budget-ratio ${b.isOverBudget ? 'over' : ''}`}>
                            {formatCurrency(b.spent, currency)} / {formatCurrency(b.limit, currency)}
                          </span>
                        </div>
                        <div
                          className="progress-track"
                          role="progressbar"
                          aria-label={`${b.category?.name || 'Category'} budget usage`}
                          aria-valuenow={Math.round(b.percentage)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuetext={`${b.percentage}% used, ${
                            b.isOverBudget
                              ? `over budget by ${formatCurrency(Math.abs(b.remaining), currency)}`
                              : `${formatCurrency(b.remaining, currency)} remaining`
                          }`}
                        >
                          <div
                            className={`progress-fill ${
                              b.isOverBudget ? 'danger' : b.percentage >= 80 ? 'warning' : 'ok'
                            }`}
                            style={{ width: `${clampedPct}%` }}
                          />
                        </div>
                        <div className="budget-mini-foot">
                          <span>{b.percentage}% used</span>
                          {b.isOverBudget ? (
                            <span className="over-badge">
                              Over by {formatCurrency(Math.abs(b.remaining), currency)}
                            </span>
                          ) : (
                            <span className="muted">
                              {formatCurrency(b.remaining, currency)} remaining
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Recent Transactions</h2>
                <Link to="/transactions" className="text-link">
                  View all
                </Link>
              </div>
              {!summary?.recentTransactions?.length ? (
                <EmptyState
                  icon={Receipt}
                  title="No transactions this month"
                  description="Record your first income or expense to start seeing activity here."
                  action={
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setTxModalOpen(true)}
                    >
                      Add Transaction
                    </button>
                  }
                />
              ) : (
                <ul className="recent-tx-list">
                  {summary.recentTransactions.map((tx) => (
                    <li key={tx.id} className="recent-tx-item">
                      <div className="recent-tx-left">
                        <CategoryBadge category={tx.category} />
                        <div>
                          <div className="recent-tx-title">{tx.title}</div>
                          <div className="recent-tx-date">{formatDate(tx.date)}</div>
                        </div>
                      </div>
                      <span className={`tx-amount ${tx.type}`}>
                        {tx.type === 'income' ? '+' : '-'}
                        {formatCurrency(tx.amount, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}

      <TransactionModal
        isOpen={txModalOpen}
        categories={categories}
        onSave={handleAddTransaction}
        onClose={() => setTxModalOpen(false)}
      />
    </div>
  );
}
