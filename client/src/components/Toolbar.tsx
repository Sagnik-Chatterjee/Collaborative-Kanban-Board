import { UNASSIGNED_FILTER, type BoardFilters } from "../hooks/useBoardFilters";
import { PRIORITIES, type ConnectionState, type Priority } from "../types/kanban";

type ToolbarProps = {
  filters: BoardFilters;
  assignees: string[];
  hasActiveFilters: boolean;
  connectionState: ConnectionState;
  onSearchChange: (value: string) => void;
  onPriorityChange: (value: "" | Priority) => void;
  onAssigneeChange: (value: string) => void;
  onClearFilters: () => void;
  onCreateClick: () => void;
};

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  connected: "Live",
  reconnecting: "Reconnecting…",
  disconnected: "Offline",
};

export function Toolbar({
  filters,
  assignees,
  hasActiveFilters,
  connectionState,
  onSearchChange,
  onPriorityChange,
  onAssigneeChange,
  onClearFilters,
  onCreateClick,
}: ToolbarProps) {
  return (
    <header className="toolbar">
      <div className="toolbar-brand">
        <div className="brand-title-row">
          <h1>Kanban Board</h1>
          <span className={`connection-pill connection-pill--${connectionState}`}>
            <span className="connection-dot" />
            {CONNECTION_LABELS[connectionState]}
          </span>
        </div>
      </div>

      <div className="toolbar-controls">
        <input
          type="search"
          className="control-input search-input"
          placeholder="Search tasks"
          aria-label="Search tasks"
          value={filters.search}
          onChange={(e) => onSearchChange(e.target.value)}
        />

        <select
          className="control-select"
          aria-label="Filter by priority"
          value={filters.priority}
          onChange={(e) => onPriorityChange(e.target.value as "" | Priority)}
        >
          <option value="">All priorities</option>
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority.charAt(0).toUpperCase() + priority.slice(1)} priority
            </option>
          ))}
        </select>

        <select
          className="control-select"
          aria-label="Filter by assignee"
          value={filters.assignee}
          onChange={(e) => onAssigneeChange(e.target.value)}
        >
          <option value="">All assignees</option>
          <option value={UNASSIGNED_FILTER}>Unassigned</option>
          {assignees.map((assignee) => (
            <option key={assignee} value={assignee}>
              {assignee}
            </option>
          ))}
        </select>

        {hasActiveFilters && (
          <button type="button" className="btn btn-secondary" onClick={onClearFilters}>
            Clear filters
          </button>
        )}

        <button type="button" className="btn btn-primary" onClick={onCreateClick}>
          + New Task
        </button>
      </div>
    </header>
  );
}
