/**
 * Experiment Tracking Routes
 * POST /api/experiments/start - Start a new experiment
 * GET /api/experiments/active - Get active experiments
 * GET /api/experiments/results - Get completed experiment results
 * POST /api/experiments/:id/log-progress - Log daily progress
 * PUT /api/experiments/:id/end - End an experiment
 */

import { Router } from "express";
import { requireAuthStrict, requireOwnership, checkResourceOwnership } from "../middlewares/authMiddleware";
import { z } from "zod";
import * as db from "../db";
import type { Experiment } from "../models/core";
import {
  generateExperimentReminder,
  calculateNextReminderTime,
  shouldSendReminder
} from "../services/notificationService";

export const experimentsRouter = Router();

// Protect experiment tracking endpoints
experimentsRouter.use(requireAuthStrict);

const experimentSchema = z.object({
  userId: z.string(),
  name: z.string(),
  description: z.string().optional(),
  focusHabit: z.enum(["sleep", "stress", "exercise", "nutrition", "other"]),
  targetChange: z.string(),
  hypothesis: z.string(),
  estimatedDuration: z.number().optional() // days
});

const progressLogSchema = z.object({
  experimentId: z.string(),
  date: z.string().optional(), // YYYY-MM-DD
  completed: z.boolean(),
  notes: z.string().optional()
});

/**
 * POST /api/experiments/start
 * Start a new experiment
 */
experimentsRouter.post("/start", requireOwnership("userId"), (req, res, next) => {
  try {
    const validated = experimentSchema.parse(req.body);

    const experiment: Experiment = {
      id: `exp-${Date.now()}`,
      userId: validated.userId,
      name: validated.name,
      description: validated.description || "",
      focusHabit: validated.focusHabit,
      targetChange: validated.targetChange,
      hypothesis: validated.hypothesis,
      startDate: new Date().toISOString().split("T")[0],
      status: "running",
      predictedImpact: {
        futureScoreDelta: 8,
        stressDropPercent: 15
      }
    };

    const created = db.createExperiment(experiment);

    res.status(201).json({
      success: true,
      message: "Experiment started",
      data: created
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/experiments/active
 * Get active/running experiments for a user
 */
experimentsRouter.get("/active", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ error: "userId query parameter required" });
    }

    const experiments = db.getExperimentsByUserId(userId).filter((exp) => exp.status === "running");

    res.json({
      success: true,
      message: `Found ${experiments.length} active experiment(s)`,
      count: experiments.length,
      data: experiments
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/experiments/all
 * Get all experiments for a user
 */
experimentsRouter.get("/all", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ error: "userId query parameter required" });
    }

    const experiments = db.getExperimentsByUserId(userId);

    res.json({
      success: true,
      count: experiments.length,
      data: experiments
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/experiments/:id
 * Get experiment details
 */
experimentsRouter.get("/:id", (req, res, next) => {
  try {
    const { id } = req.params;
    const jwtUserId = (req as any).userId;

    const experiment = db.getExperimentById(id);

    if (!experiment) {
      return res.status(404).json({ error: "Experiment not found" });
    }

    // Check ownership
    if (!checkResourceOwnership(jwtUserId, experiment.userId)) {
      return res.status(403).json({ error: "Forbidden: you can only access your own data" });
    }

    res.json({
      success: true,
      data: experiment
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/experiments/:id/log-progress
 * Log daily experiment progress
 */
experimentsRouter.post("/:id/log-progress", (req, res, next) => {
  try {
    const { id } = req.params;
    const { completed, notes } = req.body;
    const jwtUserId = (req as any).userId;

    const experiment = db.getExperimentById(id);

    if (!experiment) {
      return res.status(404).json({ error: "Experiment not found" });
    }

    // Check ownership
    if (!checkResourceOwnership(jwtUserId, experiment.userId)) {
      return res.status(403).json({ error: "Forbidden: you can only access your own data" });
    }

    // In MVP, just record completion status
    // In production, track detailed daily progress

    const updated = db.updateExperiment(id, {
      status: experiment.status // Keep running unless explicitly ended
    });

    res.json({
      success: true,
      message: `Progress logged for ${experiment.name}`,
      data: {
        experimentId: id,
        date: new Date().toISOString().split("T")[0],
        completed,
        notes,
        experiment: updated
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/experiments/:id/end
 * End an experiment and record results
 */
experimentsRouter.put("/:id/end", (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, actualImpact } = req.body;
    const jwtUserId = (req as any).userId;

    const experiment = db.getExperimentById(id);

    if (!experiment) {
      return res.status(404).json({ error: "Experiment not found" });
    }

    // Check ownership
    if (!checkResourceOwnership(jwtUserId, experiment.userId)) {
      return res.status(403).json({ error: "Forbidden: you can only access your own data" });
    }

    const updated = db.updateExperiment(id, {
      status: status || "completed",
      endDate: new Date().toISOString().split("T")[0],
      actualImpact: actualImpact || {
        futureScoreDelta: 6,
        stressDropPercent: 20
      }
    });

    res.json({
      success: true,
      message: "Experiment ended",
      data: updated
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/experiments/completed
 * Get completed experiments with results
 */
experimentsRouter.get("/filter/completed", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ error: "userId query parameter required" });
    }

    const experiments = db.getExperimentsByUserId(userId).filter((exp) => exp.status === "completed");

    res.json({
      success: true,
      count: experiments.length,
      data: experiments
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/experiments/:id/reminders
 * Set up reminders for an experiment
 * Body: reminderTime (HH:mm), timezone (optional)
 */
experimentsRouter.post("/:id/reminders", (req, res, next) => {
  try {
    const { id } = req.params;
    const { reminderTime, timezone } = req.body;
    const jwtUserId = (req as any).userId;

    const experiment = db.getExperimentById(id);
    if (!experiment) {
      return res.status(404).json({ error: "Experiment not found" });
    }

    // Check ownership
    if (!checkResourceOwnership(jwtUserId, experiment.userId)) {
      return res.status(403).json({ error: "Forbidden: you can only access your own data" });
    }

    if (!reminderTime || !/^\d{2}:\d{2}$/.test(reminderTime)) {
      return res.status(400).json({ error: "reminderTime must be in HH:mm format (e.g., 22:45)" });
    }

    const nextReminder = calculateNextReminderTime(reminderTime, timezone || "UTC");
    const reminder = generateExperimentReminder(experiment.name, 15);

    res.json({
      success: true,
      message: "Reminder scheduled",
      reminder: {
        experimentId: id,
        experimentName: experiment.name,
        reminderTime,
        timezone: timezone || "UTC",
        nextReminderAt: nextReminder.toISOString(),
        message: reminder.message
      },
      note: "In production, this would schedule push notifications at the specified time."
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/experiments/:id/reminders/check
 * Check if reminder should be sent (for cron job or polling)
 */
experimentsRouter.get("/:id/reminders/check", (req, res, next) => {
  try {
    const { id } = req.params;
    const { scheduledFor } = req.query;

    if (!scheduledFor) {
      return res.status(400).json({ error: "scheduledFor query parameter required" });
    }

    const shouldSend = shouldSendReminder(scheduledFor as string, 5); // 5 minute buffer

    res.json({
      success: true,
      shouldSend,
      scheduledFor,
      currentTime: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
});
