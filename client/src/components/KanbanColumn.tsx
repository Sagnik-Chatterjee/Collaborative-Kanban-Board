import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { ColumnStatus, Task } from "../types/kanban";
import { TaskCard } from "./TaskCard";

type KanbanColumnProps = {
  status: ColumnStatus;
  tasks: Task[];
  totalCount: number;
  isHighlighted: boolean;
  onSelectTask: (task: Task) => void;
  onAddInColumn: (status: ColumnStatus) => void;
};

export function KanbanColumn({
  status,
  tasks,
  totalCount,
  isHighlighted,
  onSelectTask,
  onAddInColumn,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: status,
    data: { type: "column", status },
  });

  const countLabel =
    tasks.length === totalCount ? `${totalCount}` : `${tasks.length} / ${totalCount}`;

  const columnKey = status.toLowerCase().replace(/\s+/g, "-");

  return (
    <section
      ref={setNodeRef}
      className={`kanban-column kanban-column--${columnKey}${
        isOver || isHighlighted ? " kanban-column--over" : ""
      }`}
      aria-label={status}
    >
      <div className="column-header">
        <div className="column-title-group">
          <span className={`column-dot column-dot--${columnKey}`} aria-hidden="true" />
          <h2>{status}</h2>
          <span className="column-count">{countLabel}</span>
        </div>
        <button
          type="button"
          className="column-add-btn"
          onClick={() => onAddInColumn(status)}
          title={`Add task to ${status}`}
          aria-label={`Add task to ${status}`}
        >
          +
        </button>
      </div>

      <SortableContext
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="column-tasks">
          {tasks.length === 0 ? (
            <div className="column-empty">Drop tasks here</div>
          ) : (
            tasks.map((task) => (
              <TaskCard key={task.id} task={task} onSelect={onSelectTask} />
            ))
          )}
        </div>
      </SortableContext>
    </section>
  );
}
