import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { CategoryIcon, COLOR_OPTIONS, ICON_OPTIONS } from '../utils/categoryIcons';
import { getErrorMessage } from '../utils/format';
import { StatusAlert } from './StatusAlert';

export function CategoryModal({ isOpen, initialCategory = null, onSave, onClose }) {
  const isEdit = Boolean(initialCategory);

  const [name, setName] = useState('');
  const [type, setType] = useState('expense');
  const [color, setColor] = useState(COLOR_OPTIONS[0]);
  const [icon, setIcon] = useState('tag');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialCategory) {
      setName(initialCategory.name || '');
      setType(initialCategory.type || 'expense');
      setColor(initialCategory.color || COLOR_OPTIONS[0]);
      setIcon(initialCategory.icon || 'tag');
    } else {
      setName('');
      setType('expense');
      setColor(COLOR_OPTIONS[0]);
      setIcon('tag');
    }
    setError('');
  }, [isOpen, initialCategory]);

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

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Category name is required.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = isEdit
        ? { name: trimmedName, color, icon }
        : { name: trimmedName, type, color, icon };
      await onSave(payload);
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
        aria-labelledby="cat-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="cat-modal-title" className="modal-title">
            {isEdit ? 'Edit Category' : 'New Custom Category'}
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

            {!isEdit && (
              <div className="form-group">
                <span className="form-label">Category Type</span>
                <div className="segmented-control" role="group" aria-label="Category type">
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
            )}

            <div className="form-group">
              <label htmlFor="cat-name" className="form-label">
                Category Name <span className="required">*</span>
              </label>
              <input
                id="cat-name"
                type="text"
                className="form-input"
                placeholder="e.g. Subscriptions"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={50}
                required
              />
            </div>

            <div className="form-group">
              <span className="form-label">Color</span>
              <div className="swatch-grid" role="radiogroup" aria-label="Category color">
                {COLOR_OPTIONS.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    role="radio"
                    aria-checked={color === swatch}
                    aria-label={`Select color ${swatch}`}
                    className={`color-swatch ${color === swatch ? 'selected' : ''}`}
                    style={{ backgroundColor: swatch }}
                    onClick={() => setColor(swatch)}
                  />
                ))}
              </div>
            </div>

            <div className="form-group">
              <span className="form-label">Icon</span>
              <div className="icon-grid" role="radiogroup" aria-label="Category icon">
                {ICON_OPTIONS.map((iconKey) => (
                  <button
                    key={iconKey}
                    type="button"
                    role="radio"
                    aria-checked={icon === iconKey}
                    aria-label={`Select ${iconKey} icon`}
                    className={`icon-choice ${icon === iconKey ? 'selected' : ''}`}
                    style={icon === iconKey ? { borderColor: color, color } : undefined}
                    onClick={() => setIcon(iconKey)}
                  >
                    <CategoryIcon name={iconKey} size={18} />
                  </button>
                ))}
              </div>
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
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Category'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
