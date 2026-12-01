import { useCallback, useEffect, useRef, useState } from "react";
import {
  CLIENT_ID,
  buildApiUrl,
  createTask as apiCreateTask,
  deleteTask as apiDeleteTask,
  fetchBoard,
  updateTask as apiUpdateTask,
} from "../api/kanbanApi";
import type {
  ColumnStatus,
  ConnectionState,
  SseEnvelope,
  Task,
  TaskCreateInput,
  TaskUpdateInput,
} from "../types/kanban";

export type ToastMessage = {
  id: string;
  message: string;
  variant: "error" | "info";
};

type DeferredSseAction =
  | { type: "upsert"; task: Task }
  | { type: "delete"; id: string };

function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position;
    return a.updatedAt.localeCompare(b.updatedAt);
  });
}

export function useKanbanBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>("reconnecting");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const serverTasksRef = useRef<Map<string, Task>>(new Map());
  const pendingCountRef = useRef<Map<string, number>>(new Map());
  const latestOpRef = useRef<Map<string, string>>(new Map());
  const deferredSseRef = useRef<Map<string, DeferredSseAction>>(new Map());
  const hasConnectedOnceRef = useRef(false);

  const pushToast = useCallback((message: string, variant: "error" | "info" = "error") => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev, { id, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const syncFromServerMap = useCallback(() => {
    setTasks((prev) => {
      const next: Task[] = [];
      const seen = new Set<string>();

      for (const existing of prev) {
        if ((pendingCountRef.current.get(existing.id) ?? 0) > 0) {
          next.push(existing);
          seen.add(existing.id);
        }
      }

      for (const serverTask of serverTasksRef.current.values()) {
        if (!seen.has(serverTask.id)) {
          next.push(serverTask);
        }
      }

      return sortTasks(next);
    });
  }, []);

  const loadBoard = useCallback(
    async (isInitial = false) => {
      if (isInitial) setLoading(true);
      try {
        const data = await fetchBoard();
        const nextMap = new Map<string, Task>();
        for (const task of data.tasks) {
          nextMap.set(task.id, task);
        }
        serverTasksRef.current = nextMap;
        syncFromServerMap();
        setLoadError(null);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load board.";
        if (isInitial) {
          setLoadError(msg);
        } else {
          pushToast(msg, "error");
        }
      } finally {
        if (isInitial) setLoading(false);
      }
    },
    [pushToast, syncFromServerMap]
  );

  useEffect(() => {
    void loadBoard(true);
  }, [loadBoard]);

  useEffect(() => {
    const eventSource = new EventSource(buildApiUrl("/api/events"));

    const applyRemoteUpsert = (task: Task) => {
      serverTasksRef.current.set(task.id, task);

      if ((pendingCountRef.current.get(task.id) ?? 0) > 0) {
        deferredSseRef.current.set(task.id, { type: "upsert", task });
        return;
      }

      setTasks((prev) => {
        const exists = prev.some((t) => t.id === task.id);
        const next = exists
          ? prev.map((t) => (t.id === task.id ? task : t))
          : [...prev, task];
        return sortTasks(next);
      });
    };

    const applyRemoteDelete = (id: string) => {
      serverTasksRef.current.delete(id);

      if ((pendingCountRef.current.get(id) ?? 0) > 0) {
        deferredSseRef.current.set(id, { type: "delete", id });
        return;
      }

      setTasks((prev) => prev.filter((t) => t.id !== id));
    };

    eventSource.addEventListener("connected", () => {
      setConnectionState("connected");
      if (hasConnectedOnceRef.current) {
        void loadBoard(false);
      }
      hasConnectedOnceRef.current = true;
    });

    eventSource.addEventListener("task:created", (event) => {
      const data = JSON.parse((event as MessageEvent<string>).data) as SseEnvelope<Task>;
      if (data.originClientId === CLIENT_ID) return;
      applyRemoteUpsert(data.payload);
    });

    eventSource.addEventListener("task:updated", (event) => {
      const data = JSON.parse((event as MessageEvent<string>).data) as SseEnvelope<Task>;
      if (data.originClientId === CLIENT_ID) return;
      applyRemoteUpsert(data.payload);
    });

    eventSource.addEventListener("task:deleted", (event) => {
      const data = JSON.parse((event as MessageEvent<string>).data) as SseEnvelope<{ id: string }>;
      if (data.originClientId === CLIENT_ID) return;
      applyRemoteDelete(data.payload.id);
    });

    eventSource.addEventListener("column:rebalanced", (event) => {
      const data = JSON.parse(
        (event as MessageEvent<string>).data
      ) as SseEnvelope<{ status: ColumnStatus; tasks: Task[] }>;
      for (const task of data.payload.tasks) {
        applyRemoteUpsert(task);
      }
    });

    eventSource.onerror = () => {
      setConnectionState("reconnecting");
    };

    return () => {
      eventSource.close();
      setConnectionState("disconnected");
    };
  }, [loadBoard]);

  const beginOp = (taskId: string) => {
    const opId = crypto.randomUUID();
    latestOpRef.current.set(taskId, opId);
    pendingCountRef.current.set(taskId, (pendingCountRef.current.get(taskId) ?? 0) + 1);
    return opId;
  };

  const endOp = (taskId: string) => {
    const remaining = Math.max(0, (pendingCountRef.current.get(taskId) ?? 1) - 1);
    if (remaining === 0) {
      pendingCountRef.current.delete(taskId);
    } else {
      pendingCountRef.current.set(taskId, remaining);
    }
    return remaining;
  };

  const settleWithDeferredOrServer = (taskId: string) => {
    const deferred = deferredSseRef.current.get(taskId);
    if (deferred) {
      deferredSseRef.current.delete(taskId);
      if (deferred.type === "delete") {
        serverTasksRef.current.delete(taskId);
        setTasks((prev) => prev.filter((t) => t.id !== taskId));
      } else {
        serverTasksRef.current.set(taskId, deferred.task);
        setTasks((prev) => {
          const exists = prev.some((t) => t.id === taskId);
          const next = exists
            ? prev.map((t) => (t.id === taskId ? deferred.task : t))
            : [...prev, deferred.task];
          return sortTasks(next);
        });
      }
      return;
    }

    const fallback = serverTasksRef.current.get(taskId);
    if (fallback) {
      setTasks((prev) => {
        const exists = prev.some((t) => t.id === taskId);
        const next = exists
          ? prev.map((t) => (t.id === taskId ? fallback : t))
          : [...prev, fallback];
        return sortTasks(next);
      });
    } else {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    }
  };

  const createTask = useCallback(
    async (input: TaskCreateInput): Promise<boolean> => {
      const tempId = `temp-${crypto.randomUUID()}`;
      const opId = beginOp(tempId);

      const columnTasks = tasks.filter((t) => t.status === input.status);
      const maxPos = columnTasks.reduce((max, t) => Math.max(max, t.position), 0);
      const optimisticTask: Task = {
        id: tempId,
        title: input.title.trim(),
        description: input.description,
        priority: input.priority,
        assignee: input.assignee.trim(),
        status: input.status,
        position: maxPos + 1000,
        updatedAt: new Date().toISOString(),
      };

      setTasks((prev) => sortTasks([...prev, optimisticTask]));

      try {
        const created = await apiCreateTask(input);
        endOp(tempId);
        serverTasksRef.current.set(created.id, created);
        setTasks((prev) => sortTasks(prev.map((t) => (t.id === tempId ? created : t))));
        return true;
      } catch (err) {
        endOp(tempId);
        if (latestOpRef.current.get(tempId) === opId) {
          setTasks((prev) => prev.filter((t) => t.id !== tempId));
        }
        pushToast(
          err instanceof Error ? err.message : "Failed to create task. Change was rolled back.",
          "error"
        );
        return false;
      }
    },
    [pushToast, tasks]
  );

  const updateTask = useCallback(
    async (id: string, patch: TaskUpdateInput): Promise<boolean> => {
      const opId = beginOp(id);

      setTasks((prev) =>
        sortTasks(
          prev.map((t) =>
            t.id === id
              ? {
                  ...t,
                  ...patch,
                  updatedAt: new Date().toISOString(),
                }
              : t
          )
        )
      );

      try {
        const updated = await apiUpdateTask(id, patch);
        const remaining = endOp(id);
        serverTasksRef.current.set(updated.id, updated);

        if (latestOpRef.current.get(id) === opId) {
          const deferred = deferredSseRef.current.get(id);
          if (remaining === 0 && deferred) {
            deferredSseRef.current.delete(id);
            if (deferred.type === "upsert" && deferred.task.updatedAt > updated.updatedAt) {
              serverTasksRef.current.set(id, deferred.task);
              setTasks((prev) => sortTasks(prev.map((t) => (t.id === id ? deferred.task : t))));
              return true;
            }
            if (deferred.type === "delete") {
              serverTasksRef.current.delete(id);
              setTasks((prev) => prev.filter((t) => t.id !== id));
              return true;
            }
          }
          setTasks((prev) => sortTasks(prev.map((t) => (t.id === id ? updated : t))));
        }
        return true;
      } catch (err) {
        const remaining = endOp(id);
        if (latestOpRef.current.get(id) === opId && remaining === 0) {
          settleWithDeferredOrServer(id);
        }
        pushToast(
          err instanceof Error ? err.message : "Failed to update task. Change was rolled back.",
          "error"
        );
        return false;
      }
    },
    [pushToast]
  );

  const deleteTask = useCallback(
    async (id: string): Promise<boolean> => {
      const opId = beginOp(id);
      setTasks((prev) => prev.filter((t) => t.id !== id));

      try {
        await apiDeleteTask(id);
        endOp(id);
        serverTasksRef.current.delete(id);
        deferredSseRef.current.delete(id);
        return true;
      } catch (err) {
        const remaining = endOp(id);
        if (latestOpRef.current.get(id) === opId && remaining === 0) {
          settleWithDeferredOrServer(id);
        }
        pushToast(
          err instanceof Error ? err.message : "Failed to delete task. Change was rolled back.",
          "error"
        );
        return false;
      }
    },
    [pushToast]
  );

  return {
    tasks,
    loading,
    loadError,
    connectionState,
    toasts,
    dismissToast,
    reloadBoard: () => loadBoard(true),
    createTask,
    updateTask,
    deleteTask,
  };
}
