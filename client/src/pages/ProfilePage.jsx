import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldAlert, UserCheck } from 'lucide-react';
import { userApi } from '../api/services';
import { ConfirmModal } from '../components/ConfirmModal';
import { StatusAlert } from '../components/StatusAlert';
import { useAuth } from '../context/AuthContext';
import { formatDate, getErrorMessage } from '../utils/format';

export function ProfilePage() {
  const { user, updateUserState, logout } = useAuth();
  const navigate = useNavigate();

  // Profile form
  const [name, setName] = useState(user?.name || '');
  const [currency, setCurrency] = useState(user?.currency || 'USD');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState('');
  const [profileError, setProfileError] = useState('');

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Delete account
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function handleUpdateProfile(e) {
    e.preventDefault();
    setProfileSuccess('');
    setProfileError('');

    if (name.trim().length < 2) {
      setProfileError('Name must be at least 2 characters.');
      return;
    }

    setProfileSaving(true);
    try {
      const updated = await userApi.updateProfile({ name: name.trim(), currency });
      updateUserState(updated);
      setProfileSuccess('Profile updated successfully.');
    } catch (err) {
      setProfileError(getErrorMessage(err, 'Unable to update profile.'));
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPasswordSuccess('');
    setPasswordError('');

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      await userApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password changed successfully.');
    } catch (err) {
      setPasswordError(getErrorMessage(err, 'Unable to change password.'));
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleteError('');
    if (!deletePassword) {
      setDeleteError('Please enter your password to confirm.');
      return;
    }

    setDeleting(true);
    try {
      await userApi.deleteAccount(deletePassword);
      logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleteError(getErrorMessage(err, 'Unable to delete account.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Profile &amp; Account Settings</h1>
          <p className="page-subtitle">
            Manage your personal information, password, and account data.
          </p>
        </div>
      </div>

      <div className="profile-grid">
        {/* Account Overview & Update Profile */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">
              <UserCheck size={18} aria-hidden="true" /> Account Details
            </h2>
          </div>

          <div className="account-meta">
            <div>
              <span className="muted">Email</span>
              <strong>{user?.email}</strong>
            </div>
            <div>
              <span className="muted">Member Since</span>
              <strong>{formatDate(user?.createdAt)}</strong>
            </div>
          </div>

          <StatusAlert
            type="success"
            message={profileSuccess}
            onDismiss={() => setProfileSuccess('')}
          />
          <StatusAlert
            type="error"
            message={profileError}
            onDismiss={() => setProfileError('')}
          />

          <form onSubmit={handleUpdateProfile} noValidate>
            <div className="form-group">
              <label htmlFor="profile-name" className="form-label">
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                className="form-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="profile-currency" className="form-label">
                Display Currency
              </label>
              <select
                id="profile-currency"
                className="form-select"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                <option value="USD">USD ($)</option>
                <option value="INR">INR (₹)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            <button type="submit" className="btn btn-primary" disabled={profileSaving}>
              {profileSaving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        {/* Change Password */}
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">
              <KeyRound size={18} aria-hidden="true" /> Change Password
            </h2>
          </div>

          <StatusAlert
            type="success"
            message={passwordSuccess}
            onDismiss={() => setPasswordSuccess('')}
          />
          <StatusAlert
            type="error"
            message={passwordError}
            onDismiss={() => setPasswordError('')}
          />

          <form onSubmit={handleChangePassword} noValidate>
            <div className="form-group">
              <label htmlFor="current-password" className="form-label">
                Current Password
              </label>
              <input
                id="current-password"
                type="password"
                className="form-input"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="new-password" className="form-label">
                New Password (min 8 chars)
              </label>
              <input
                id="new-password"
                type="password"
                className="form-input"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="confirm-new-password" className="form-label">
                Confirm New Password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                className="form-input"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={passwordSaving}>
              {passwordSaving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>
      </div>

      {/* Danger Zone */}
      <section className="card danger-zone">
        <div className="danger-zone-content">
          <div>
            <h2 className="card-title danger-text">
              <ShieldAlert size={18} aria-hidden="true" /> Delete Account
            </h2>
            <p className="muted">
              Permanently remove your account along with all transactions, custom categories, and
              monthly budgets. This action cannot be undone.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              setDeletePassword('');
              setDeleteError('');
              setDeleteModalOpen(true);
            }}
          >
            Delete Account
          </button>
        </div>
      </section>

      <ConfirmModal
        isOpen={deleteModalOpen}
        title="Confirm Account Deletion"
        message="This will permanently delete your account and all associated transactions, categories, and budgets."
        confirmLabel="Permanently Delete"
        loading={deleting}
        onConfirm={handleDeleteAccount}
        onCancel={() => setDeleteModalOpen(false)}
      >
        <StatusAlert type="error" message={deleteError} />
        <div className="form-group">
          <label htmlFor="delete-account-password" className="form-label">
            Enter your password to confirm
          </label>
          <input
            id="delete-account-password"
            type="password"
            className="form-input"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="Your current password"
          />
        </div>
      </ConfirmModal>
    </div>
  );
}
