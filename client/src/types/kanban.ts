export const COLUMNS = ["Backlog", "Todo", "In Progress", "Done"] as const;

export const PRIORITIES = ["low", "medium", "high"] as const;

export type ColumnStatus = (typeof COLUMNS)[number];
export type Priority = (typeof PRIORITIES)[number];

export type Task = {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  assignee: string;
  status: ColumnStatus;
  position: number;
  updatedAt: string;
};

export type BoardResponse = {
  columns: ColumnStatus[];
  tasks: Task[];
};

export type TaskCreateInput = {
  title: string;
  description: string;
  priority: Priority;
  assignee: string;
  status: ColumnStatus;
};

export type TaskUpdateInput = Partial<
  Pick<Task, "title" | "description" | "priority" | "assignee" | "status" | "position">
>;

export type SseEnvelope<T> = {
  eventId: string;
  originClientId: string | null;
  timestamp: string;
  payload: T;
};

export type ConnectionState = "connected" | "reconnecting" | "disconnected";
