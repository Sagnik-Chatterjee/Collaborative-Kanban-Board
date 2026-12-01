import type { ToastMessage } from "../hooks/useKanbanBoard";

type ErrorToastProps = {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
};

export function ErrorToast({ toasts, onDismiss }: ErrorToastProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="region" aria-label="Notifications">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast toast--${toast.variant}`}
          role="alert"
        >
          <span>{toast.message}</span>
          <button
            type="button"
            className="toast-dismiss"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
