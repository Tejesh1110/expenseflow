import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getErrorMessage, toDateInputValue } from '../utils/format';
import { StatusAlert } from './StatusAlert';

export function TransactionModal({
  isOpen,
  initialTransaction = null,
  categories = [],
  onSave,
  onClose,
}) {
  const isEdit = Boolean(initialTransaction);

  const [type, setType] = useState('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(toDateInputValue());
  const [notes, setNotes] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filteredCategories = categories.filter((c) => c.type === type);

  useEffect(() => {
    if (!isOpen) return;
    if (initialTransaction) {
      const txType = initialTransaction.type || 'expense';
      setType(txType);
      setTitle(initialTransaction.title || '');
      setAmount(String(initialTransaction.amount ?? ''));
      setCategory(
        initialTransaction.category?.id || initialTransaction.category || ''
      );
      setDate(toDateInputValue(initialTransaction.date));
      setNotes(initialTransaction.notes || '');
      setIsRecurring(Boolean(initialTransaction.isRecurring));
    } else {
      setType('expense');
      setTitle('');
      setAmount('');
      const firstExpense = categories.find((c) => c.type === 'expense');
      setCategory(firstExpense?.id || '');
      setDate(toDateInputValue());
      setNotes('');
      setIsRecurring(false);
    }
    setError('');
  }, [isOpen, initialTransaction, categories]);

  useEffect(() => {
    if (!isOpen) return;
    const existsInType = filteredCategories.some((c) => c.id === category);
    if (!existsInType) {
      setCategory(filteredCategories[0]?.id || '');
    }
  }, [type, filteredCategories, category, isOpen]);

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

    const trimmedTitle = title.trim();
    const numericAmount = Number(amount);

    if (!trimmedTitle) {
      setError('Please enter a transaction title.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid positive amount greater than 0.');
      return;
    }
    if (!category) {
      setError('Please select a category.');
      return;
    }
    if (!date) {
      setError('Please select a valid date.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        title: trimmedTitle,
        amount: numericAmount,
        type,
        category,
        date,
        notes: notes.trim(),
        isRecurring,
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
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="tx-modal-title" className="modal-title">
            {isEdit ? 'Edit Transaction' : 'Add Transaction'}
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
              <span className="form-label">Transaction Type</span>
              <div className="segmented-control" role="group" aria-label="Transaction type">
                <button
                  type="button"
                  className={`segment-btn ${type === 'expense' ? 'active expense' : ''}`}
                  onClick={() => setType('expense')}
                >
                  Expense
                </button>
                <button
                  type="button"
                  className={`segment-btn ${type === 'income' ? 'active income' : ''}`}
                  onClick={() => setType('income')}
                >
                  Income
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="tx-title" className="form-label">
                Title <span className="required">*</span>
              </label>
              <input
                id="tx-title"
                type="text"
                className="form-input"
                placeholder={type === 'expense' ? 'e.g. Weekly Groceries' : 'e.g. Monthly Salary'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="tx-amount" className="form-label">
                  Amount <span className="required">*</span>
                </label>
                <input
                  id="tx-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="form-input"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="tx-date" className="form-label">
                  Date <span className="required">*</span>
                </label>
                <input
                  id="tx-date"
                  type="date"
                  className="form-input"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="tx-category" className="form-label">
                Category <span className="required">*</span>
              </label>
              <select
                id="tx-category"
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              >
                {filteredCategories.length === 0 && (
                  <option value="">No {type} categories available</option>
                )}
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="tx-notes" className="form-label">
                Description / Notes
              </label>
              <textarea
                id="tx-notes"
                className="form-textarea"
                rows={3}
                maxLength={500}
                placeholder="Optional details about this transaction..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
              />
              <span>Mark as recurring transaction</span>
            </label>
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
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
