import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export function StatusAlert({ type = 'error', message, onDismiss }) {
  if (!message) return null;

  const Icon = type === 'success' ? CheckCircle2 : type === 'info' ? Info : AlertCircle;
  const role = type === 'error' ? 'alert' : 'status';

  return (
    <div className={`alert alert-${type}`} role={role}>
      <Icon size={18} aria-hidden="true" className="alert-icon" />
      <span className="alert-text">{message}</span>
      {onDismiss && (
        <button
          type="button"
          className="alert-close"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
