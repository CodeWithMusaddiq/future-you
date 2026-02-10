import { Router } from "express";
import { requireAuthStrict, requireOwnership } from "../middlewares/authMiddleware";
import { z } from "zod";

import {
  createExperiment,
  getExperimentsByUserId,
  getExperimentById,
  updateExperiment,
  getDailyHabitLogsByUserIdAndDateRange,
  getStressLogsByUserIdAndDateRange,
  getMedicalRecordsByUserId,
  getUserById
} from "../db";
import { simulateFuture } from "../services/futureSimulatorService";
import { detectCompoundPatterns } from "../services/compoundPatternService";

const experimentSchema = z.object({
  userId: z.string(),
  name: z.string(),
  description: z.string(),
  focusHabit: z.enum(["sleep", "stress", "exercise", "nutrition", "other"]),
  targetChange: z.string(),
  hypothesis: z.string(),
  startDate: z.string(),
  endDate: z.string().optional(),
  status: z.enum(["planned", "running", "completed", "cancelled"]).default("planned"),
  predictedImpact: z
    .object({
      futureScoreDelta: z.number().optional(),
      stressDropPercent: z.number().optional()
    })
    .default({})
});

// Schema for experiment results
const experimentResultsSchema = z.object({
  actualImpact: z.object({
    futureScoreDelta: z.number().optional(),
    stressDropPercent: z.number().optional()
  })
});

export const experimentsRouter = Router();

// Protect all experiments endpoints
experimentsRouter.use(requireAuthStrict);

/**
 * POST /experiments/start
 * Start a new experiment
 */
experimentsRouter.post("/start", requireOwnership("userId"), (req, res, next) => {
  try {
    const parsed = experimentSchema.parse(req.body);

    const user = getUserById(parsed.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const experiment = createExperiment({
      id: `exp-${parsed.userId}-${Date.now()}`,
      ...parsed,
      status: "running"
    });

    res.status(201).json(experiment);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /experiments/list
 * Get all experiments for a user
 * Query: userId
 */
experimentsRouter.get("/list", requireOwnership("userId"), (req, res, next) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: "userId query parameter is required" });
    }

    const user = getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const experiments = getExperimentsByUserId(userId);
    res.json({ userId, count: experiments.length, experiments });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /experiments/:experimentId
 * Get a specific experiment
 */
experimentsRouter.get("/:experimentId", (req, res, next) => {
  try {
    const { experimentId } = req.params;
    const jwtUserId = (req as any).userId;

    const experiment = getExperimentById(experimentId);
    if (!experiment) {
      return res.status(404).json({ error: "Experiment not found" });
    }

    // Check ownership
    if (experiment.userId !== jwtUserId) {
      return res.status(403).json({ error: "Forbidden: you can only access your own data" });
    }

    res.json(experiment);
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /experiments/:experimentId
 * Update experiment status or log daily progress
 */
experimentsRouter.patch("/:experimentId", (req, res, next) => {
  try {
    const { experimentId } = req.params;
    const { status, daysCompleted } = req.body;
    const jwtUserId = (req as any).userId;

    const experiment = getExperimentById(experimentId);
    if (!experiment) {
      return res.status(404).json({ error: "Experiment not found" });
    }

    // Check ownership
    if (experiment.userId !== jwtUserId) {
      return res.status(403).json({ error: "Forbidden: you can only access your own data" });
    }

    const updates: any = {};
    if (status) updates.status = status;

    const updated = updateExperiment(experimentId, updates);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /experiments/:experimentId/log-day
 * Log a day of the experiment (success or failure)
 */
experimentsRouter.post("/:experimentId/log-day", (req, res, next) => {
  try {
    const { experimentId } = req.params;
    const { completed } = req.body;
    const jwtUserId = (req as any).userId;

    const experiment = getExperimentById(experimentId);
    if (!experiment) {
      return res.status(404).json({ error: "Experiment not found" });
    }

    // Check ownership
    if (experiment.userId !== jwtUserId) {
      return res.status(403).json({ error: "Forbidden: you can only access your own data" });
    }

    if (typeof completed !== "boolean") {
      return res.status(400).json({ error: "completed field must be boolean" });
    }

    // Log daily progress (simplified: just return full confirmation)
    const updated = updateExperiment(experimentId, {
      status: experiment.status
    });

    res.json({ experimentId, dailyLog: { completed, logged: true } });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /experiments/:experimentId/complete
 * Complete experiment and calculate results
 */
experimentsRouter.post("/:experimentId/complete", (req, res, next) => {
  try {
    const { experimentId } = req.params;
    const jwtUserId = (req as any).userId;

    const experiment = getExperimentById(experimentId);
    if (!experiment) {
      return res.status(404).json({ error: "Experiment not found" });
    }

    // Check ownership
    if (experiment.userId !== jwtUserId) {
      return res.status(403).json({ error: "Forbidden: you can only access your own data" });
    }

    const user = getUserById(experiment.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Calculate before/after snapshots
    const startDate = experiment.startDate;
    const endDate = experiment.endDate || new Date().toISOString().slice(0, 10);

    // Get data before experiment (2 weeks before start)
    const beforeStart = new Date(experiment.startDate);
    beforeStart.setDate(beforeStart.getDate() - 14);
    const beforeEndDate = new Date(experiment.startDate);
    beforeEndDate.setDate(beforeEndDate.getDate() - 1);

    const beforeHabits = getDailyHabitLogsByUserIdAndDateRange(
      experiment.userId,
      beforeStart.toISOString().slice(0, 10),
      beforeEndDate.toISOString().slice(0, 10)
    );
    const beforeStress = getStressLogsByUserIdAndDateRange(
      experiment.userId,
      beforeStart.toISOString().slice(0, 10),
      beforeEndDate.toISOString().slice(0, 10)
    );

    // Get data after experiment
    const afterHabits = getDailyHabitLogsByUserIdAndDateRange(
      experiment.userId,
      startDate,
      endDate
    );
    const afterStress = getStressLogsByUserIdAndDateRange(
      experiment.userId,
      startDate,
      endDate
    );

    const medical = getMedicalRecordsByUserId(experiment.userId);

    // Calculate before score
    const beforeSnapshot = simulateFuture({
      userId: experiment.userId,
      horizonYears: 5,
      habitsWindow: { habits: beforeHabits, stress: beforeStress },
      medicalRecords: medical
    });

    // Calculate after score
    const afterSnapshot = simulateFuture({
      userId: experiment.userId,
      horizonYears: 5,
      habitsWindow: { habits: afterHabits, stress: afterStress },
      medicalRecords: medical
    });

    const futureDelta = afterSnapshot.physicalHealth - beforeSnapshot.physicalHealth;
    const stressDropPercent =
      beforeStress.length > 0
        ? ((beforeStress.reduce((sum, s) => sum + s.level, 0) / beforeStress.length -
            afterStress.reduce((sum, s) => sum + s.level, 0) / afterStress.length) /
            (beforeStress.reduce((sum, s) => sum + s.level, 0) / beforeStress.length)) *
          100
        : 0;

    const updated = updateExperiment(experimentId, {
      status: "completed",
      endDate,
      actualImpact: {
        futureScoreDelta: Math.round(futureDelta * 10) / 10,
        stressDropPercent: Math.round(stressDropPercent * 10) / 10
      }
    });

    // Build results card
    const results = {
      experiment: updated,
      beforeSnapshot: {
        physicalHealth: beforeSnapshot.physicalHealth,
        mentalResilience: beforeSnapshot.mentalResilience,
        energyLevels: beforeSnapshot.energyLevels,
        averageStress: beforeStress.length
          ? Math.round((beforeStress.reduce((sum, s) => sum + s.level, 0) / beforeStress.length) * 10) / 10
          : 0
      },
      afterSnapshot: {
        physicalHealth: afterSnapshot.physicalHealth,
        mentalResilience: afterSnapshot.mentalResilience,
        energyLevels: afterSnapshot.energyLevels,
        averageStress: afterStress.length
          ? Math.round((afterStress.reduce((sum, s) => sum + s.level, 0) / afterStress.length) * 10) / 10
          : 0
      },
      deltas: {
        physicalHealth: Math.round((afterSnapshot.physicalHealth - beforeSnapshot.physicalHealth) * 10) / 10,
        mentalResilience: Math.round((afterSnapshot.mentalResilience - beforeSnapshot.mentalResilience) * 10) / 10,
        energyLevels: Math.round((afterSnapshot.energyLevels - beforeSnapshot.energyLevels) * 10) / 10,
        stress: Math.round(stressDropPercent * 10) / 10
      },
      outcome: generateOutcome(experiment, updated!)
    };

    res.json(results);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /experiments/suggestions
 * Get suggested experiments based on user's data and past experiments
 * Query: userId
 */
experimentsRouter.get("/suggestions", requireOwnership("userId"), (req, res, next) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: "userId query parameter is required" });
    }

    const user = getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const habits = getDailyHabitLogsByUserIdAndDateRange(
      userId,
      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      new Date().toISOString().slice(0, 10)
    );
    const stressLogs = getStressLogsByUserIdAndDateRange(
      userId,
      new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      new Date().toISOString().slice(0, 10)
    );
    const pastExperiments = getExperimentsByUserId(userId);

    // Generate suggestions based on lowest-scoring areas
    const suggestions: Array<{
      name: string;
      description: string;
      focusHabit: string;
      hypothesis: string;
      predictedImpact: any;
      reason: string;
    }> = [];

    // Simple suggestion logic: based on patterns
    const pattern = detectCompoundPatterns(habits, stressLogs);

    if (pattern && pattern.type === "negative_cycle") {
      suggestions.push({
        name: `Fix ${pattern.leveragePoint} first`,
        description: `A 7-day experiment targeting ${pattern.leveragePoint}`,
        focusHabit: pattern.leveragePoint as any,
        hypothesis: `Improving ${pattern.leveragePoint} will break the negative feedback loop`,
        predictedImpact: {
          futureScoreDelta: 12,
          stressDropPercent: 30
        },
        reason: `We detected a compound pattern. This is the leverage point.`
      });
    }

    // Check sleep patterns
    const avgSleep = habits.length ? habits.reduce((sum, h) => sum + (h.sleepHours ?? 0), 0) / habits.length : 0;
    if (avgSleep < 6.5) {
      suggestions.push({
        name: "Sleep by 11pm (7 nights)",
        description: "Go to bed by 11pm for 7 consecutive nights",
        focusHabit: "sleep",
        hypothesis: "Getting 7+ hours of sleep will reduce stress and boost energy",
        predictedImpact: {
          futureScoreDelta: 10,
          stressDropPercent: 25
        },
        reason: `Your average sleep (${Math.round(avgSleep * 10) / 10}h) is below optimal.`
      });
    }

    // Check stress patterns
    const avgStress = stressLogs.length ? stressLogs.reduce((sum, s) => sum + s.level, 0) / stressLogs.length : 0;
    if (avgStress >= 3.5) {
      suggestions.push({
        name: "Daily 10-minute walk (7 days)",
        description: "Take a 10-minute walk daily to reduce stress",
        focusHabit: "exercise",
        hypothesis: "Regular movement reduces chronic stress levels",
        predictedImpact: {
          futureScoreDelta: 8,
          stressDropPercent: 20
        },
        reason: `Your stress levels (${Math.round(avgStress * 10) / 10}/5) are elevated.`
      });
    }

    // Default suggestion
    if (suggestions.length === 0) {
      suggestions.push({
        name: "Morning routine consistency (14 days)",
        description: "Establish a consistent morning routine (7am wake, 30min movement, water)",
        focusHabit: "other",
        hypothesis: "Routine and consistency improve overall wellbeing",
        predictedImpact: {
          futureScoreDelta: 7,
          stressDropPercent: 15
        },
        reason: "Building consistency is the foundation of lasting habit change."
      });
    }

    res.json({
      userId,
      suggestions: suggestions.slice(0, 3) // Return top 3
    });
  } catch (err) {
    next(err);
  }
});

// Helper: Generate outcome message
function generateOutcome(originalExperiment: any, completedExperiment: any): string {
  const predicted = originalExperiment.predictedImpact?.stressDropPercent || 0;
  const actual = completedExperiment.actualImpact?.stressDropPercent || 0;

  if (actual > predicted * 1.2) {
    return `Predicted ${predicted}% but you achieved ${actual}%. You crushed it!`;
  } else if (actual >= predicted * 0.8) {
    return `Right on track. Predicted ${predicted}%, achieved ${actual}%. Strong work!`;
  } else if (actual >= 0) {
    return `Predicted ${predicted}%, achieved ${actual}%. Keep going—consistency compounds over time.`;
  } else {
    return `This experiment didn't work as expected. Let's try a different approach next time.`;
  }
}

