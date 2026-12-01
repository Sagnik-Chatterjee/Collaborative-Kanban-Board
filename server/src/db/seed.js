import crypto from "node:crypto";
import { POSITION_STEP } from "../constants.js";
import { Task } from "../models/Task.js";

const INITIAL_TASKS = [
  {
    title: "Design board column layout",
    description: "Set up Backlog, Todo, In Progress, and Done columns with responsive spacing.",
    priority: "medium",
    assignee: "Aarav",
    status: "Done",
    position: POSITION_STEP,
  },
  {
    title: "Implement real-time SSE stream",
    description: "Broadcast create, update, and delete events to connected clients without page reload.",
    priority: "high",
    assignee: "Priya",
    status: "In Progress",
    position: POSITION_STEP,
  },
  {
    title: "Add optimistic drag rollback",
    description: "Restore previous card position and show an error banner if the API fails.",
    priority: "high",
    assignee: "Rohan",
    status: "Todo",
    position: POSITION_STEP,
  },
  {
    title: "Sync filters with URL query params",
    description: "Persist search text, priority, and assignee filters in URL search parameters.",
    priority: "medium",
    assignee: "Priya",
    status: "Todo",
    position: POSITION_STEP * 2,
  },
  {
    title: "Support task detail drawer",
    description: "Allow editing description, priority, assignee, and status from a detail modal.",
    priority: "low",
    assignee: "Meera",
    status: "Backlog",
    position: POSITION_STEP,
  },
  {
    title: "Handle concurrent task updates",
    description: "Avoid overwriting unsaved local or optimistic edits when remote events arrive.",
    priority: "high",
    assignee: "Aarav",
    status: "Backlog",
    position: POSITION_STEP * 2,
  },
];

export async function seedInitialTasks() {
  const count = await Task.countDocuments();
  if (count > 0) return;

  const now = new Date().toISOString();
  await Task.insertMany(
    INITIAL_TASKS.map((task) => ({
      ...task,
      id: crypto.randomUUID(),
      updatedAt: now,
    }))
  );
  console.log(`Seeded ${INITIAL_TASKS.length} initial tasks`);
}
