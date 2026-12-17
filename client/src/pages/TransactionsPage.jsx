import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Receipt,
  Repeat,
  Search,
  Trash2,
} from 'lucide-react';
import { categoryApi, transactionApi } from '../api/services';
import { CategoryBadge } from '../components/CategoryBadge';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { StatusAlert } from '../components/StatusAlert';
import { TransactionModal } from '../components/TransactionModal';
import { useAuth } from '../context/AuthContext';
import { formatCurrency, formatDate, getErrorMessage } from '../utils/format';

export function TransactionsPage() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sort, setSort] = useState('date_desc');
  const [page, setPage] = useState(1);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const list = await categoryApi.list();
      setCategories(list);
    } catch {
      // Categories failure is surfaced when loading transactions if API is down
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: 10,
        sort,
      };
      if (search.trim()) params.search = search.trim();
      if (typeFilter) params.type = typeFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const data = await transactionApi.list(params);
      setTransactions(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load transactions.'));
    } finally {
      setLoading(false);
    }
  }, [page, sort, search, typeFilter, categoryFilter, startDate, endDate]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  function handleResetFilters() {
    setSearch('');
    setTypeFilter('');
    setCategoryFilter('');
    setStartDate('');
    setEndDate('');
    setSort('date_desc');
    setPage(1);
  }

  async function handleSaveTransaction(payload) {
    if (editingTx) {
      await transactionApi.update(editingTx.id, payload);
      setFeedback('Transaction updated successfully.');
    } else {
      await transactionApi.create(payload);
      setFeedback('Transaction added successfully.');
      setPage(1);
    }
    setEditingTx(null);
    await loadTransactions();
  }

  async function handleConfirmDelete() {
    if (!deletingTx) return;
    setDeleteLoading(true);
    try {
      await transactionApi.remove(deletingTx.id);
      setDeletingTx(null);
      setFeedback('Transaction deleted.');
      await loadTransactions();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete transaction.'));
      setDeletingTx(null);
    } finally {
      setDeleteLoading(false);
    }
  }

  const hasActiveFilters = Boolean(
    search || typeFilter || categoryFilter || startDate || endDate || sort !== 'date_desc'
  );

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Transactions</h1>
          <p className="page-subtitle">
            Record, search, filter, and manage your income and expenses.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingTx(null);
            setModalOpen(true);
          }}
        >
          <Plus size={18} aria-hidden="true" />
          <span>Add Transaction</span>
        </button>
      </div>

      <StatusAlert type="success" message={feedback} onDismiss={() => setFeedback('')} />
      <StatusAlert type="error" message={error} onDismiss={() => setError('')} />

      {/* Filter Bar */}
      <section className="card filter-card" aria-label="Filter transactions">
        <div className="filter-grid">
          <div className="form-group">
            <label htmlFor="tx-search" className="form-label">
              Search
            </label>
            <div className="input-with-icon">
              <Search size={16} aria-hidden="true" />
              <input
                id="tx-search"
                type="search"
                className="form-input"
                placeholder="Search title or notes..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="tx-filter-type" className="form-label">
              Type
            </label>
            <select
              id="tx-filter-type"
              className="form-select"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setCategoryFilter('');
                setPage(1);
              }}
            >
              <option value="">All Types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="tx-filter-category" className="form-label">
              Category
            </label>
            <select
              id="tx-filter-category"
              className="form-select"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {categories
                .filter((c) => !typeFilter || c.type === typeFilter)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type})
                  </option>
                ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="tx-filter-start" className="form-label">
              From Date
            </label>
            <input
              id="tx-filter-start"
              type="date"
              className="form-input"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="form-group">
            <label htmlFor="tx-filter-end" className="form-label">
              To Date
            </label>
            <input
              id="tx-filter-end"
              type="date"
              className="form-input"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="form-group">
            <label htmlFor="tx-sort" className="form-label">
              Sort By
            </label>
            <select
              id="tx-sort"
              className="form-select"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
            >
              <option value="date_desc">Newest First</option>
              <option value="date_asc">Oldest First</option>
              <option value="amount_desc">Highest Amount</option>
              <option value="amount_asc">Lowest Amount</option>
            </select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="filter-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetFilters}>
              Clear Filters
            </button>
          </div>
        )}
      </section>

      {/* Transactions List */}
      <section className="card">
        {loading ? (
          <div className="loading-panel" role="status">
            <div className="spinner" />
            <span>Loading transactions...</span>
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={hasActiveFilters ? 'No matching transactions' : 'No transactions recorded yet'}
            description={
              hasActiveFilters
                ? 'Try adjusting or clearing your filters.'
                : 'Add your first income or expense transaction to start tracking.'
            }
            action={
              hasActiveFilters ? (
                <button type="button" className="btn btn-secondary" onClick={handleResetFilters}>
                  Clear Filters
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setEditingTx(null);
                    setModalOpen(true);
                  }}
                >
                  Add Transaction
                </button>
              )
            }
          />
        ) : (
          <>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Date</th>
                    <th className="align-right">Amount</th>
                    <th className="align-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td>
                        <div className="tx-title-cell">
                          <span className="tx-title">{tx.title}</span>
                          {tx.isRecurring && (
                            <span className="pill-badge" title="Recurring transaction">
                              <Repeat size={12} aria-hidden="true" />
                              Recurring
                            </span>
                          )}
                        </div>
                        {tx.notes && <div className="tx-notes">{tx.notes}</div>}
                      </td>
                      <td>
                        <CategoryBadge category={tx.category} />
                      </td>
                      <td>{formatDate(tx.date)}</td>
                      <td className="align-right">
                        <span className={`tx-amount ${tx.type}`}>
                          {tx.type === 'income' ? '+' : '-'}
                          {formatCurrency(tx.amount, currency)}
                        </span>
                      </td>
                      <td className="align-right">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Edit ${tx.title}`}
                            onClick={() => {
                              setEditingTx(tx);
                              setModalOpen(true);
                            }}
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            aria-label={`Delete ${tx.title}`}
                            onClick={() => setDeletingTx(tx)}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="pagination-bar">
              <span className="muted">
                Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="pagination-buttons">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <span>Next</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <TransactionModal
        isOpen={modalOpen}
        initialTransaction={editingTx}
        categories={categories}
        onSave={handleSaveTransaction}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deletingTx)}
        title="Delete Transaction"
        message={
          deletingTx
            ? `Are you sure you want to delete "${deletingTx.title}" (${formatCurrency(
                deletingTx.amount,
                currency
              )})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
}
