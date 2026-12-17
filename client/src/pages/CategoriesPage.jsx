import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import { categoryApi } from '../api/services';
import { CategoryModal } from '../components/CategoryModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { StatusAlert } from '../components/StatusAlert';
import { useAuth } from '../context/AuthContext';
import { CategoryIcon } from '../utils/categoryIcons';
import { formatCurrency, getErrorMessage } from '../utils/format';

export function CategoriesPage() {
  const { user } = useAuth();
  const currency = user?.currency || 'USD';

  const [categories, setCategories] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [deletingCat, setDeletingCat] = useState(null);
  const [reassignTo, setReassignTo] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await categoryApi.list();
      setCategories(list);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load categories.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  async function handleSaveCategory(payload) {
    if (editingCat) {
      await categoryApi.update(editingCat.id, payload);
      setFeedback('Category updated successfully.');
    } else {
      await categoryApi.create(payload);
      setFeedback('Custom category created successfully.');
    }
    setEditingCat(null);
    await loadCategories();
  }

  function openDeleteModal(cat) {
    setDeletingCat(cat);
    setReassignTo('');
    setDeleteError('');
  }

  async function handleConfirmDelete() {
    if (!deletingCat) return;
    setDeleteLoading(true);
    setDeleteError('');
    try {
      await categoryApi.remove(deletingCat.id, reassignTo || undefined);
      setDeletingCat(null);
      setReassignTo('');
      setFeedback(`Category "${deletingCat.name}" deleted.`);
      await loadCategories();
    } catch (err) {
      const code = err?.response?.data?.code;
      if (code === 'CATEGORY_IN_USE') {
        setDeleteError(
          `${getErrorMessage(err)} Choose a replacement category below to safely reassign existing records.`
        );
      } else {
        setDeleteError(getErrorMessage(err, 'Unable to delete category.'));
      }
    } finally {
      setDeleteLoading(false);
    }
  }

  const visibleCategories = categories.filter(
    (c) => activeTab === 'all' || c.type === activeTab
  );

  const replacementCandidates = deletingCat
    ? categories.filter((c) => c.type === deletingCat.type && c.id !== deletingCat.id)
    : [];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Categories</h1>
          <p className="page-subtitle">
            Organize transactions with default and custom categories.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setEditingCat(null);
            setModalOpen(true);
          }}
        >
          <Plus size={18} aria-hidden="true" />
          <span>New Category</span>
        </button>
      </div>

      <StatusAlert type="success" message={feedback} onDismiss={() => setFeedback('')} />
      <StatusAlert type="error" message={error} onDismiss={() => setError('')} />

      <div className="tabs" role="tablist" aria-label="Filter categories by type">
        {[
          { key: 'all', label: `All (${categories.length})` },
          {
            key: 'expense',
            label: `Expenses (${categories.filter((c) => c.type === 'expense').length})`,
          },
          {
            key: 'income',
            label: `Income (${categories.filter((c) => c.type === 'income').length})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="loading-panel" role="status">
          <div className="spinner" />
          <span>Loading categories...</span>
        </div>
      ) : visibleCategories.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Tags}
            title="No categories found"
            description="Create a custom category to organize your transactions."
          />
        </div>
      ) : (
        <div className="categories-grid">
          {visibleCategories.map((cat) => (
            <article key={cat.id} className="card category-card">
              <div className="category-card-top">
                <div className="category-card-identity">
                  <span
                    className="category-avatar"
                    style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                  >
                    <CategoryIcon name={cat.icon} size={20} />
                  </span>
                  <div>
                    <h2 className="category-card-name">{cat.name}</h2>
                    <div className="category-card-tags">
                      <span className={`type-tag ${cat.type}`}>{cat.type}</span>
                      <span className="origin-tag">{cat.isDefault ? 'Default' : 'Custom'}</span>
                    </div>
                  </div>
                </div>

                <div className="row-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Edit ${cat.name}`}
                    onClick={() => {
                      setEditingCat(cat);
                      setModalOpen(true);
                    }}
                  >
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Delete ${cat.name}`}
                    onClick={() => openDeleteModal(cat)}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="category-card-stats">
                <div>
                  <span className="muted">Transactions</span>
                  <strong>{cat.transactionCount || 0}</strong>
                </div>
                <div>
                  <span className="muted">Total Volume</span>
                  <strong>{formatCurrency(cat.totalAmount || 0, currency)}</strong>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <CategoryModal
        isOpen={modalOpen}
        initialCategory={editingCat}
        onSave={handleSaveCategory}
        onClose={() => {
          setModalOpen(false);
          setEditingCat(null);
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deletingCat)}
        title="Delete Category"
        message={
          deletingCat
            ? `Delete "${deletingCat.name}"? If any transactions or budgets use this category, choose a replacement below so no data is lost.`
            : ''
        }
        confirmLabel={reassignTo ? 'Reassign & Delete' : 'Delete Category'}
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setDeletingCat(null);
          setDeleteError('');
          setReassignTo('');
        }}
      >
        <StatusAlert type="error" message={deleteError} />
        {(deletingCat?.transactionCount > 0 || deleteError) && replacementCandidates.length > 0 && (
          <div className="form-group">
            <label htmlFor="reassign-cat" className="form-label">
              Reassign existing transactions & budgets to:
            </label>
            <select
              id="reassign-cat"
              className="form-select"
              value={reassignTo}
              onChange={(e) => setReassignTo(e.target.value)}
            >
              <option value="">-- Do not reassign --</option>
              {replacementCandidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </ConfirmModal>
    </div>
  );
}
