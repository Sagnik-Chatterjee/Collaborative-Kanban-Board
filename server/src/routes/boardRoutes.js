import crypto from "node:crypto";
import express from "express";
import { COLUMNS, MIN_POSITION_GAP, POSITION_STEP, PRIORITIES } from "../constants.js";
import { sseHub } from "../events/sseHub.js";
import { failureMiddleware } from "../middleware/failureMiddleware.js";
import { Task } from "../models/Task.js";

const router = express.Router();

async function getNextColumnPosition(status) {
  const lastTask = await Task.findOne({ status }).sort({ position: -1 }).lean();
  return lastTask ? lastTask.position + POSITION_STEP : POSITION_STEP;
}

async function rebalanceColumnIfNeeded(status) {
  const columnTasks = await Task.find({ status }).sort({ position: 1, updatedAt: 1 });
  let needsRebalance = false;

  for (let i = 1; i < columnTasks.length; i += 1) {
    if (Math.abs(columnTasks[i].position - columnTasks[i - 1].position) < MIN_POSITION_GAP) {
      needsRebalance = true;
      break;
    }
  }

  if (!needsRebalance) {
    return null;
  }

  const operations = columnTasks.map((task, index) => ({
    updateOne: {
      filter: { id: task.id },
      update: { $set: { position: (index + 1) * POSITION_STEP } },
    },
  }));

  if (operations.length > 0) {
    await Task.bulkWrite(operations);
  }

  const refreshed = await Task.find({ status }).sort({ position: 1, updatedAt: 1 });
  return refreshed.map((task) => task.toJSON());
}

router.get("/board", async (_req, res, next) => {
  try {
    const tasks = await Task.find().sort({ position: 1, updatedAt: 1 });
    res.json({
      columns: COLUMNS,
      tasks: tasks.map((task) => task.toJSON()),
    });
  } catch (err) {
    next(err);
  }
});

router.get("/events", (req, res) => {
  sseHub.addClient(req, res);
});

router.post("/tasks", failureMiddleware, async (req, res, next) => {
  try {
    const { title, description = "", priority = "medium", assignee = "", status = "Backlog" } = req.body ?? {};

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ error: "Task title is required." });
    }
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: `Priority must be one of: ${PRIORITIES.join(", ")}.` });
    }
    if (!COLUMNS.includes(status)) {
      return res.status(400).json({ error: `Status must be one of: ${COLUMNS.join(", ")}.` });
    }
    if (typeof description !== "string" || typeof assignee !== "string") {
      return res.status(400).json({ error: "Description and assignee must be strings." });
    }

    const position = await getNextColumnPosition(status);
    const task = await Task.create({
      id: crypto.randomUUID(),
      title: title.trim(),
      description,
      priority,
      assignee: assignee.trim(),
      status,
      position,
      updatedAt: new Date().toISOString(),
    });

    const payload = task.toJSON();
    const originClientId = req.get("X-Client-Id") ?? null;
    sseHub.broadcast("task:created", payload, originClientId);

    return res.status(201).json(payload);
  } catch (err) {
    return next(err);
  }
});

router.patch("/tasks/:id", failureMiddleware, async (req, res, next) => {
  try {
    const task = await Task.findOne({ id: req.params.id });
    if (!task) {
      return res.status(404).json({ error: "Task not found." });
    }

    const { title, description, priority, assignee, status, position } = req.body ?? {};

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({ error: "Task title cannot be empty." });
      }
      task.title = title.trim();
    }

    if (description !== undefined) {
      if (typeof description !== "string") {
        return res.status(400).json({ error: "Description must be a string." });
      }
      task.description = description;
    }

    if (priority !== undefined) {
      if (!PRIORITIES.includes(priority)) {
        return res.status(400).json({ error: `Priority must be one of: ${PRIORITIES.join(", ")}.` });
      }
      task.priority = priority;
    }

    if (assignee !== undefined) {
      if (typeof assignee !== "string") {
        return res.status(400).json({ error: "Assignee must be a string." });
      }
      task.assignee = assignee.trim();
    }

    const previousStatus = task.status;
    let nextStatus = previousStatus;
    if (status !== undefined) {
      if (!COLUMNS.includes(status)) {
        return res.status(400).json({ error: `Status must be one of: ${COLUMNS.join(", ")}.` });
      }
      nextStatus = status;
      task.status = nextStatus;
    }

    const positionOrStatusChanged = position !== undefined || nextStatus !== previousStatus;
    if (position !== undefined) {
      if (typeof position !== "number" || !Number.isFinite(position)) {
        return res.status(400).json({ error: "Position must be a finite number." });
      }
      task.position = position;
    } else if (nextStatus !== previousStatus) {
      task.position = await getNextColumnPosition(nextStatus);
    }

    task.updatedAt = new Date().toISOString();
    await task.save();

    const originClientId = req.get("X-Client-Id") ?? null;
    let responseTask = task.toJSON();

    if (positionOrStatusChanged) {
      const rebalancedTasks = await rebalanceColumnIfNeeded(nextStatus);
      if (rebalancedTasks) {
        const updatedSelf = rebalancedTasks.find((t) => t.id === responseTask.id);
        if (updatedSelf) {
          responseTask = updatedSelf;
        }
        sseHub.broadcast(
          "column:rebalanced",
          { status: nextStatus, tasks: rebalancedTasks },
          originClientId
        );
      }
    }

    sseHub.broadcast("task:updated", responseTask, originClientId);
    return res.json(responseTask);
  } catch (err) {
    return next(err);
  }
});

router.delete("/tasks/:id", failureMiddleware, async (req, res, next) => {
  try {
    const deleted = await Task.findOneAndDelete({ id: req.params.id });
    if (!deleted) {
      return res.status(404).json({ error: "Task not found." });
    }

    const originClientId = req.get("X-Client-Id") ?? null;
    sseHub.broadcast("task:deleted", { id: deleted.id }, originClientId);

    return res.json({ id: deleted.id });
  } catch (err) {
    return next(err);
  }
});

export default router;
