import { useMemo, useState } from "react";
import { ErrorToast } from "./components/ErrorToast";
import { KanbanBoard } from "./components/KanbanBoard";
import { TaskDetailModal } from "./components/TaskDetailModal";
import { Toolbar } from "./components/Toolbar";
import { useBoardFilters } from "./hooks/useBoardFilters";
import { useKanbanBoard } from "./hooks/useKanbanBoard";
import type { ColumnStatus, Task } from "./types/kanban";

type ModalState =
  | { open: false }
  | { open: true; mode: "create"; initialStatus: ColumnStatus }
  | { open: true; mode: "edit"; taskId: string };

export function App() {
  const {
    tasks,
    loading,
    loadError,
    connectionState,
    toasts,
    dismissToast,
    reloadBoard,
    createTask,
    updateTask,
    deleteTask,
  } = useKanbanBoard();

  const {
    filters,
    assignees,
    filteredTasks,
    hasActiveFilters,
    setSearch,
    setPriority,
    setAssignee,
    clearFilters,
  } = useBoardFilters(tasks);

  const [modalState, setModalState] = useState<ModalState>({ open: false });

  const selectedTask: Task | null = useMemo(() => {
    if (!modalState.open || modalState.mode !== "edit") return null;
    return tasks.find((t) => t.id === modalState.taskId) ?? null;
  }, [modalState, tasks]);

  return (
    <div className="app-shell">
      <Toolbar
        filters={filters}
        assignees={assignees}
        hasActiveFilters={hasActiveFilters}
        connectionState={connectionState}
        onSearchChange={setSearch}
        onPriorityChange={setPriority}
        onAssigneeChange={setAssignee}
        onClearFilters={clearFilters}
        onCreateClick={() =>
          setModalState({ open: true, mode: "create", initialStatus: "Backlog" })
        }
      />

      {loading ? (
        <div className="board-status">Loading board…</div>
      ) : loadError ? (
        <div className="board-status board-status--error">
          <p>{loadError}</p>
          <button type="button" className="btn btn-primary" onClick={reloadBoard}>
            Retry
          </button>
        </div>
      ) : (
        <KanbanBoard
          allTasks={tasks}
          visibleTasks={filteredTasks}
          onMoveTask={updateTask}
          onSelectTask={(task) =>
            setModalState({ open: true, mode: "edit", taskId: task.id })
          }
          onAddInColumn={(status) =>
            setModalState({ open: true, mode: "create", initialStatus: status })
          }
        />
      )}

      <TaskDetailModal
        isOpen={modalState.open}
        mode={modalState.open ? modalState.mode : "create"}
        task={selectedTask}
        initialStatus={
          modalState.open && modalState.mode === "create"
            ? modalState.initialStatus
            : "Backlog"
        }
        onClose={() => setModalState({ open: false })}
        onCreate={createTask}
        onUpdate={updateTask}
        onDelete={deleteTask}
      />

      <ErrorToast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
