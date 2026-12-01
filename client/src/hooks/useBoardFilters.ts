import { useCallback, useEffect, useMemo, useState } from "react";
import { PRIORITIES, type Priority, type Task } from "../types/kanban";

export const UNASSIGNED_FILTER = "__unassigned__";

export type BoardFilters = {
  search: string;
  priority: "" | Priority;
  assignee: string;
};

function readFiltersFromUrl(): BoardFilters {
  const params = new URLSearchParams(window.location.search);
  const search = params.get("q") ?? "";
  const rawPriority = params.get("priority") ?? "";
  const priority = (PRIORITIES as readonly string[]).includes(rawPriority)
    ? (rawPriority as Priority)
    : "";
  const assignee = params.get("assignee") ?? "";

  return { search, priority, assignee };
}

function writeFiltersToUrl(filters: BoardFilters) {
  const params = new URLSearchParams(window.location.search);

  if (filters.search.trim()) {
    params.set("q", filters.search);
  } else {
    params.delete("q");
  }

  if (filters.priority) {
    params.set("priority", filters.priority);
  } else {
    params.delete("priority");
  }

  if (filters.assignee) {
    params.set("assignee", filters.assignee);
  } else {
    params.delete("assignee");
  }

  const query = params.toString();
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  window.history.replaceState(null, "", nextUrl);
}

export function useBoardFilters(tasks: Task[]) {
  const [filters, setFilters] = useState<BoardFilters>(readFiltersFromUrl);

  useEffect(() => {
    writeFiltersToUrl(filters);
  }, [filters]);

  useEffect(() => {
    const handlePopState = () => {
      setFilters(readFiltersFromUrl());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const setSearch = useCallback((search: string) => {
    setFilters((prev) => ({ ...prev, search }));
  }, []);

  const setPriority = useCallback((priority: "" | Priority) => {
    setFilters((prev) => ({ ...prev, priority }));
  }, []);

  const setAssignee = useCallback((assignee: string) => {
    setFilters((prev) => ({ ...prev, assignee }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({ search: "", priority: "", assignee: "" });
  }, []);

  const assignees = useMemo(() => {
    const set = new Set<string>();
    for (const task of tasks) {
      if (task.assignee.trim()) {
        set.add(task.assignee.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const query = filters.search.trim().toLowerCase();

    return tasks.filter((task) => {
      if (query && !task.title.toLowerCase().includes(query)) {
        return false;
      }
      if (filters.priority && task.priority !== filters.priority) {
        return false;
      }
      if (filters.assignee) {
        if (filters.assignee === UNASSIGNED_FILTER) {
          if (task.assignee.trim() !== "") return false;
        } else if (task.assignee.trim() !== filters.assignee) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, filters]);

  const hasActiveFilters = Boolean(filters.search.trim() || filters.priority || filters.assignee);

  return {
    filters,
    assignees,
    filteredTasks,
    hasActiveFilters,
    setSearch,
    setPriority,
    setAssignee,
    clearFilters,
  };
}
