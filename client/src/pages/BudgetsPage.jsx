import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { budgetApi, categoryApi } from '../api/services';
import { BudgetModal } from '../components/BudgetModal';
import { CategoryBadge } from '../components/CategoryBadge';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { StatusAlert } from '../components/StatusAlert';
import { useAuth } from '../context/AuthContext';
import {
  formatCurrency,
  formatMonthName,
  getCurrentMonth,
  getErrorMessage,
} from '../utils/format';

export function BudgetsPage() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [month, setMonth] = useState(getCurrentMonth());
  const [budgets, setBudgets] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [deletingBudget, setDeletingBudget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [budgetItems, expCats] = await Promise.all([
        budgetApi.list(month),
        categoryApi.list('expense'),
      ]);
      setBudgets(budgetItems);
      setExpenseCategories(expCats);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load budgets.'));
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveBudget(payload) {
    if (editingBudget) {
      await budgetApi.update(editingBudget.id, payload);
      setFeedback('Budget updated successfully.');
    } else {
      await budgetApi.create(payload);
      setFeedback('Monthly budget created.');
    }
    setEditingBudget(null);
    await loadData();
  }

  async function handleConfirmDelete() {
    if (!deletingBudget) return;
    setDeleteLoading(true);
    try {
      await budgetApi.remove(deletingBudget.id);
      setDeletingBudget(null);
      setFeedback('Budget deleted.');
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete budget.'));
      setDeletingBudget(null);
    } finally {
      setDeleteLoading(false);
    }
  }

  const totalLimit = budgets.reduce((sum, b) => sum + b.limit, 0);
  const totalSpent = budgets.reduce((sum, b) => sum + b.spent, 0);
  const overBudgetCount = budgets.filter((b) => b.isOverBudget).length;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Monthly Budgets</h1>
          <p className="page-subtitle">
            Spending limits and progress for {formatMonthName(month)}
          </p>
        </div>

        <div className="page-actions">
          <div className="inline-field">
            <label htmlFor="budgets-month" className="sr-only">
              Select budget month
            </label>
            <input
              id="budgets-month"
              type="month"
              className="form-input"
              value={month}
              onChange={(e) => setMonth(e.target.value || getCurrentMonth())}
            />
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingBudget(null);
              setModalOpen(true);
            }}
          >
            <Plus size={18} aria-hidden="true" />
            <span>Create Budget</span>
          </button>
        </div>
      </div>

      <StatusAlert type="success" message={feedback} onDismiss={() => setFeedback('')} />
      <StatusAlert type="error" message={error} onDismiss={() => setError('')} />

      {budgets.length > 0 && (
        <section className="stats-grid stats-grid-3" aria-label="Budget summary">
          <article className="stat-card">
            <span className="stat-label">Total Budgeted</span>
            <p className="stat-value">{formatCurrency(totalLimit, currency)}</p>
          </article>
          <article className="stat-card">
            <span className="stat-label">Total Spent</span>
            <p className="stat-value expense">{formatCurrency(totalSpent, currency)}</p>
          </article>
          <article className="stat-card">
            <span className="stat-label">Alerts</span>
            <p className={`stat-value ${overBudgetCount > 0 ? 'negative' : 'positive'}`}>
              {overBudgetCount > 0 ? `${overBudgetCount} Over Budget` : 'All Within Limit'}
            </p>
          </article>
        </section>
      )}

      {loading ? (
        <div className="loading-panel" role="status">
          <div className="spinner" />
          <span>Loading budgets...</span>
        </div>
      ) : budgets.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={PiggyBank}
            title={`No budgets set for ${formatMonthName(month)}`}
            description="Create a monthly limit for any expense category to monitor spending automatically."
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEditingBudget(null);
                  setModalOpen(true);
                }}
              >
                Create Budget
              </button>
            }
          />
        </div>
      ) : (
        <div className="budgets-grid">
          {budgets.map((b) => {
            const clampedPct = Math.min(100, b.percentage);
            return (
              <article
                key={b.id}
                className={`card budget-card ${b.isOverBudget ? 'over-budget' : ''}`}
              >
                <div className="budget-card-header">
                  <CategoryBadge category={b.category} />
                  <div className="row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Edit ${b.category?.name || 'category'} budget`}
                      onClick={() => {
                        setEditingBudget(b);
                        setModalOpen(true);
                      }}
                    >
                      <Pencil size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label={`Delete ${b.category?.name || 'category'} budget`}
                      onClick={() => setDeletingBudget(b)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="budget-figures">
                  <div>
                    <span className="muted">Spent</span>
                    <strong>{formatCurrency(b.spent, currency)}</strong>
                  </div>
                  <div>
                    <span className="muted">Limit</span>
                    <strong>{formatCurrency(b.limit, currency)}</strong>
                  </div>
                  <div>
                    <span className="muted">{b.isOverBudget ? 'Over by' : 'Remaining'}</span>
                    <strong className={b.isOverBudget ? 'negative' : 'positive'}>
                      {formatCurrency(Math.abs(b.remaining), currency)}
                    </strong>
                  </div>
                </div>

                <div
                  className="progress-track"
                  role="progressbar"
                  aria-label={`${b.category?.name || 'Category'} budget progress`}
                  aria-valuenow={Math.round(b.percentage)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuetext={`${b.percentage}% of ${formatCurrency(b.limit, currency)} used`}
                >
                  <div
                    className={`progress-fill ${
                      b.isOverBudget ? 'danger' : b.percentage >= 80 ? 'warning' : 'ok'
                    }`}
                    style={{ width: `${clampedPct}%` }}
                  />
                </div>

                <div className="budget-card-footer">
                  <span className="muted">{b.percentage}% utilized</span>
                  {b.isOverBudget && (
                    <span className="over-badge" role="status">
                      <AlertTriangle size={14} aria-hidden="true" />
                      Over budget warning
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <BudgetModal
        isOpen={modalOpen}
        initialBudget={editingBudget}
        defaultMonth={month}
        expenseCategories={expenseCategories}
        onSave={handleSaveBudget}
        onClose={() => {
          setModalOpen(false);
          setEditingBudget(null);
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deletingBudget)}
        title="Delete Budget"
        message={
          deletingBudget
            ? `Remove the ${formatMonthName(deletingBudget.month)} budget for "${
                deletingBudget.category?.name || 'this category'
              }"? Existing transactions will remain untouched.`
            : ''
        }
        confirmLabel="Delete Budget"
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingBudget(null)}
      />
    </div>
  );
}
