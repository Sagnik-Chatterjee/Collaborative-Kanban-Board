import crypto from "node:crypto";
import mongoose from "mongoose";
import { COLUMNS, PRIORITIES } from "../constants.js";

const cleanTransform = (_doc, ret) => {
  delete ret._id;
  delete ret.__v;
  return ret;
};

const taskSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: "",
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      required: true,
      default: "medium",
    },
    assignee: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: COLUMNS,
      required: true,
      default: "Backlog",
    },
    position: {
      type: Number,
      required: true,
    },
    updatedAt: {
      type: String,
      required: true,
      default: () => new Date().toISOString(),
    },
  },
  {
    versionKey: false,
    toJSON: { transform: cleanTransform },
    toObject: { transform: cleanTransform },
  }
);

taskSchema.index({ status: 1, position: 1 });

export const Task = mongoose.model("Task", taskSchema);
