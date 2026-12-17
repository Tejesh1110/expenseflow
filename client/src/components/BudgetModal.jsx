import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getCurrentMonth, getErrorMessage } from '../utils/format';
import { StatusAlert } from './StatusAlert';

export function BudgetModal({
  isOpen,
  initialBudget = null,
  defaultMonth,
  expenseCategories = [],
  onSave,
  onClose,
}) {
  const isEdit = Boolean(initialBudget);

  const [category, setCategory] = useState('');
  const [month, setMonth] = useState(defaultMonth || getCurrentMonth());
  const [limit, setLimit] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialBudget) {
      setCategory(initialBudget.category?.id || initialBudget.category || '');
      setMonth(initialBudget.month || defaultMonth || getCurrentMonth());
      setLimit(String(initialBudget.limit ?? ''));
    } else {
      setCategory(expenseCategories[0]?.id || '');
      setMonth(defaultMonth || getCurrentMonth());
      setLimit('');
    }
    setError('');
  }, [isOpen, initialBudget, defaultMonth, expenseCategories]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const numericLimit = Number(limit);
    if (!category) {
      setError('Please select an expense category.');
      return;
    }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      setError('Please select a valid month.');
      return;
    }
    if (!Number.isFinite(numericLimit) || numericLimit <= 0) {
      setError('Budget limit must be greater than 0.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        category,
        month,
        limit: numericLimit,
      });
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={() => !submitting && onClose()}>
      <div
        className="modal modal-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="budget-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="budget-modal-title" className="modal-title">
            {isEdit ? 'Edit Monthly Budget' : 'Create Monthly Budget'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            <StatusAlert type="error" message={error} onDismiss={() => setError('')} />

            <div className="form-group">
              <label htmlFor="budget-category" className="form-label">
                Expense Category <span className="required">*</span>
              </label>
              <select
                id="budget-category"
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              >
                {expenseCategories.length === 0 && (
                  <option value="">No expense categories available</option>
                )}
                {expenseCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="budget-month" className="form-label">
                Month <span className="required">*</span>
              </label>
              <input
                id="budget-month"
                type="month"
                className="form-input"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="budget-limit" className="form-label">
                Monthly Limit <span className="required">*</span>
              </label>
              <input
                id="budget-limit"
                type="number"
                step="0.01"
                min="0.01"
                className="form-input"
                placeholder="e.g. 500.00"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEdit ? 'Update Budget' : 'Save Budget'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
