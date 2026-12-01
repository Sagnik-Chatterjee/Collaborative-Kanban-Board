import { useEffect, useState, type FormEvent } from "react";
import {
  COLUMNS,
  PRIORITIES,
  type ColumnStatus,
  type Priority,
  type Task,
  type TaskCreateInput,
  type TaskUpdateInput,
} from "../types/kanban";

type TaskDetailModalProps = {
  isOpen: boolean;
  mode: "create" | "edit";
  task: Task | null;
  initialStatus: ColumnStatus;
  onClose: () => void;
  onCreate: (input: TaskCreateInput) => Promise<boolean>;
  onUpdate: (id: string, patch: TaskUpdateInput) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
};

export function TaskDetailModal({
  isOpen,
  mode,
  task,
  initialStatus,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: TaskDetailModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [assignee, setAssignee] = useState("");
  const [status, setStatus] = useState<ColumnStatus>(initialStatus);
  const [isDirty, setIsDirty] = useState(false);
  const [baseUpdatedAt, setBaseUpdatedAt] = useState<string | null>(null);
  const [hasRemoteConflict, setHasRemoteConflict] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    setValidationError(null);
    setConfirmDelete(false);
    setHasRemoteConflict(false);

    if (mode === "create") {
      setTitle("");
      setDescription("");
      setPriority("medium");
      setAssignee("");
      setStatus(initialStatus);
      setIsDirty(false);
      setBaseUpdatedAt(null);
    } else if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setPriority(task.priority);
      setAssignee(task.assignee);
      setStatus(task.status);
      setIsDirty(false);
      setBaseUpdatedAt(task.updatedAt);
    }
    // Initialize form only when modal opens or switches task id/mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, mode, task?.id, initialStatus]);

  useEffect(() => {
    if (!isOpen || mode !== "edit" || !task || !baseUpdatedAt) return;
    if (task.updatedAt === baseUpdatedAt) return;

    if (!isDirty) {
      setTitle(task.title);
      setDescription(task.description);
      setPriority(task.priority);
      setAssignee(task.assignee);
      setStatus(task.status);
      setBaseUpdatedAt(task.updatedAt);
      setHasRemoteConflict(false);
    } else {
      setHasRemoteConflict(true);
    }
  }, [isOpen, mode, task, baseUpdatedAt, isDirty]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isDeletedRemotely = mode === "edit" && task === null;

  const handleLoadLatest = () => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description);
    setPriority(task.priority);
    setAssignee(task.assignee);
    setStatus(task.status);
    setBaseUpdatedAt(task.updatedAt);
    setIsDirty(false);
    setHasRemoteConflict(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setValidationError("Title is required.");
      return;
    }

    if (mode === "create") {
      onClose();
      void onCreate({
        title: title.trim(),
        description,
        priority,
        assignee: assignee.trim(),
        status,
      });
      return;
    }

    if (!task) return;

    const patch: TaskUpdateInput = {
      title: title.trim(),
      description,
      priority,
      assignee: assignee.trim(),
      status,
    };

    onClose();
    void onUpdate(task.id, patch);
  };

  const handleDelete = () => {
    if (!task) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    onClose();
    void onDelete(task.id);
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="task-drawer" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="drawer-header">
          <h2 id="modal-title">{mode === "create" ? "Create Task" : "Task Details"}</h2>
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            aria-label="Close details"
          >
            ×
          </button>
        </div>

        {isDeletedRemotely ? (
          <div className="drawer-body">
            <div className="conflict-banner conflict-banner--danger">
              <p>This task was deleted by another user.</p>
            </div>
            <div className="drawer-actions">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <form className="drawer-body" onSubmit={handleSubmit}>
            {hasRemoteConflict && (
              <div className="conflict-banner">
                <span>Another user updated this task while you were editing.</span>
                <button
                  type="button"
                  className="btn-link"
                  onClick={handleLoadLatest}
                >
                  Load latest
                </button>
              </div>
            )}

            {validationError && <p className="form-error">{validationError}</p>}

            <label className="form-field">
              <span>Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setIsDirty(true);
                  setValidationError(null);
                }}
                placeholder="Enter task title"
                autoFocus
              />
            </label>

            <label className="form-field">
              <span>Description</span>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setIsDirty(true);
                }}
                placeholder="Add task details..."
              />
            </label>

            <div className="form-grid">
              <label className="form-field">
                <span>Status</span>
                <select
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value as ColumnStatus);
                    setIsDirty(true);
                  }}
                >
                  {COLUMNS.map((col) => (
                    <option key={col} value={col}>
                      {col}
                    </option>
                  ))}
                </select>
              </label>

              <label className="form-field">
                <span>Priority</span>
                <select
                  value={priority}
                  onChange={(e) => {
                    setPriority(e.target.value as Priority);
                    setIsDirty(true);
                  }}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="form-field">
              <span>Assignee</span>
              <input
                type="text"
                value={assignee}
                onChange={(e) => {
                  setAssignee(e.target.value);
                  setIsDirty(true);
                }}
                placeholder="e.g. Priya"
              />
            </label>

            {mode === "edit" && task && (
              <p className="task-meta-timestamp">
                Last updated: {new Date(task.updatedAt).toLocaleString()}
              </p>
            )}

            <div className="drawer-actions">
              {mode === "edit" && (
                <button
                  type="button"
                  className={`btn ${confirmDelete ? "btn-danger" : "btn-danger-outline"}`}
                  onClick={handleDelete}
                >
                  {confirmDelete ? "Confirm Delete" : "Delete"}
                </button>
              )}
              <div className="drawer-actions-right">
                <button type="button" className="btn btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {mode === "create" ? "Create Task" : "Save Changes"}
                </button>
              </div>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
