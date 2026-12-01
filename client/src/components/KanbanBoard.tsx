import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useMemo, useState } from "react";
import { COLUMNS, type ColumnStatus, type Task, type TaskUpdateInput } from "../types/kanban";
import { KanbanColumn } from "./KanbanColumn";
import { TaskCard } from "./TaskCard";

type KanbanBoardProps = {
  allTasks: Task[];
  visibleTasks: Task[];
  onMoveTask: (id: string, patch: TaskUpdateInput) => Promise<boolean>;
  onSelectTask: (task: Task) => void;
  onAddInColumn: (status: ColumnStatus) => void;
};

export function KanbanBoard({
  allTasks,
  visibleTasks,
  onMoveTask,
  onSelectTask,
  onAddInColumn,
}: KanbanBoardProps) {
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<ColumnStatus | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const activeTask = useMemo(
    () => (activeTaskId ? allTasks.find((t) => t.id === activeTaskId) ?? null : null),
    [activeTaskId, allTasks]
  );

  const visibleByColumn = useMemo(() => {
    const grouped: Record<ColumnStatus, Task[]> = {
      Backlog: [],
      Todo: [],
      "In Progress": [],
      Done: [],
    };
    for (const task of visibleTasks) {
      grouped[task.status].push(task);
    }
    return grouped;
  }, [visibleTasks]);

  const totalByColumn = useMemo(() => {
    const counts: Record<ColumnStatus, number> = {
      Backlog: 0,
      Todo: 0,
      "In Progress": 0,
      Done: 0,
    };
    for (const task of allTasks) {
      counts[task.status] += 1;
    }
    return counts;
  }, [allTasks]);

  const resolveColumnFromOverId = (overId: string): ColumnStatus | null => {
    if ((COLUMNS as readonly string[]).includes(overId)) {
      return overId as ColumnStatus;
    }
    const overTask = allTasks.find((t) => t.id === overId);
    return overTask ? overTask.status : null;
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveTaskId(String(event.active.id));
  };

  const handleDragOver = (event: DragOverEvent) => {
    if (!event.over) {
      setOverColumn(null);
      return;
    }
    setOverColumn(resolveColumnFromOverId(String(event.over.id)));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTaskId(null);
    setOverColumn(null);

    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    const draggedTask = allTasks.find((t) => t.id === activeId);
    if (!draggedTask) return;

    const targetStatus = resolveColumnFromOverId(overId);
    if (!targetStatus) return;

    const columnWithoutDragged = allTasks
      .filter((t) => t.status === targetStatus && t.id !== activeId)
      .sort((a, b) => {
        if (a.position !== b.position) return a.position - b.position;
        return a.updatedAt.localeCompare(b.updatedAt);
      });

    let insertIndex = columnWithoutDragged.length;

    if (overId !== targetStatus) {
      const overTaskIndex = columnWithoutDragged.findIndex((t) => t.id === overId);
      if (overTaskIndex !== -1) {
        if (draggedTask.status === targetStatus) {
          const originalColumn = allTasks
            .filter((t) => t.status === targetStatus)
            .sort((a, b) => {
              if (a.position !== b.position) return a.position - b.position;
              return a.updatedAt.localeCompare(b.updatedAt);
            });
          const oldIndex = originalColumn.findIndex((t) => t.id === activeId);
          const overOrigIndex = originalColumn.findIndex((t) => t.id === overId);
          insertIndex = oldIndex < overOrigIndex ? overTaskIndex + 1 : overTaskIndex;
        } else {
          const activeTranslated = active.rect.current.translated;
          const activeCenterY = activeTranslated
            ? activeTranslated.top + activeTranslated.height / 2
            : 0;
          const overCenterY = over.rect.top + over.rect.height / 2;
          insertIndex = activeCenterY > overCenterY ? overTaskIndex + 1 : overTaskIndex;
        }
      }
    }

    const prevTask = columnWithoutDragged[insertIndex - 1];
    const nextTask = columnWithoutDragged[insertIndex];

    let nextPosition: number;
    if (!prevTask && !nextTask) {
      nextPosition = 1000;
    } else if (!prevTask) {
      nextPosition = nextTask.position - 1000;
    } else if (!nextTask) {
      nextPosition = prevTask.position + 1000;
    } else {
      nextPosition = (prevTask.position + nextTask.position) / 2;
    }

    if (draggedTask.status === targetStatus && activeId === overId) {
      return;
    }

    if (draggedTask.status === targetStatus && nextPosition === draggedTask.position) {
      return;
    }

    void onMoveTask(activeId, {
      status: targetStatus,
      position: nextPosition,
    });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        setActiveTaskId(null);
        setOverColumn(null);
      }}
    >
      <main className="kanban-board">
        {COLUMNS.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            tasks={visibleByColumn[status]}
            totalCount={totalByColumn[status]}
            isHighlighted={overColumn === status}
            onSelectTask={onSelectTask}
            onAddInColumn={onAddInColumn}
          />
        ))}
      </main>

      <DragOverlay>
        {activeTask ? (
          <TaskCard task={activeTask} onSelect={() => {}} isOverlay />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
