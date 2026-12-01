import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Task } from "../types/kanban";

type TaskCardProps = {
  task: Task;
  onSelect: (task: Task) => void;
  isOverlay?: boolean;
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function TaskCard({ task, onSelect, isOverlay = false }: TaskCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: { type: "task", task },
    disabled: isOverlay,
  });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  return (
    <article
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      className={`task-card${isDragging ? " task-card--dragging" : ""}${
        isOverlay ? " task-card--overlay" : ""
      }`}
      onClick={() => {
        if (!isDragging) {
          onSelect(task);
        }
      }}
      {...(isOverlay ? {} : attributes)}
      {...(isOverlay ? {} : listeners)}
    >
      <div className="task-card-top">
        <span className={`priority-badge priority-badge--${task.priority}`}>
          {task.priority}
        </span>
        <span className="task-updated">{formatTime(task.updatedAt)}</span>
      </div>

      <h3 className="task-title">{task.title}</h3>

      {task.description && (
        <p className="task-description-preview">{task.description}</p>
      )}

      <div className="task-card-footer">
        <span className="assignee-chip">
          {task.assignee ? (
            <>
              <span className="assignee-avatar" aria-hidden="true">
                {task.assignee.trim().charAt(0).toUpperCase()}
              </span>
              {task.assignee}
            </>
          ) : (
            "Unassigned"
          )}
        </span>
      </div>
    </article>
  );
}
