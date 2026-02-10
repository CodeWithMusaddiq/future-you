import { Router } from "express";
import { requireAuthStrict, requireOwnership } from "../middlewares/authMiddleware";
import { z } from "zod";

import { createStressLog, getStressLogsByUserId, getStressLogsByUserIdAndDateRange, getUserById } from "../db";
import {
  getBreathingExercises,
  getBreathingExerciseById,
  getRecommendedBreathingExercise,
  generateBreathingInstructions
} from "../services/breathingExerciseService";

const stressLogSchema = z.object({
  userId: z.string(),
  timestamp: z.string(), // ISO format
  level: z.number().min(1).max(5),
  trigger: z.enum(["work", "relationships", "health", "money", "other"]).optional()
});

export const stressRouter = Router();

// Protect stress endpoints
stressRouter.use(requireAuthStrict);

/**
 * POST /stress/checkin
 * Log stress level with optional trigger
 */
stressRouter.post("/checkin", requireOwnership("userId"), (req, res, next) => {
  try {
    const parsed = stressLogSchema.parse(req.body);

    // Verify user exists
    const user = getUserById(parsed.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const log = createStressLog({
      id: `stress-${parsed.userId}-${Date.now()}`,
      userId: parsed.userId,
      timestamp: parsed.timestamp,
      level: parsed.level as 1 | 2 | 3 | 4 | 5,
      trigger: parsed.trigger
    });

    res.status(201).json(log);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /stress/history
 * Get stress logs for a user (with optional date range)
 * Query params: userId, startDate (YYYY-MM-DD), endDate (YYYY-MM-DD)
 */
stressRouter.get("/history", requireOwnership("userId"), (req, res, next) => {
  try {
    const userId = req.query.userId as string;
    const startDate = (req.query.startDate as string) || undefined;
    const endDate = (req.query.endDate as string) || undefined;

    if (!userId) {
      return res.status(400).json({ error: "userId query parameter is required" });
    }

    const user = getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    let logs;
    if (startDate && endDate) {
      logs = getStressLogsByUserIdAndDateRange(userId, startDate, endDate);
    } else {
      logs = getStressLogsByUserId(userId);
    }

    res.json({ userId, count: logs.length, logs });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /stress/breathing-exercises
 * Get available breathing exercises
 */
stressRouter.get("/breathing-exercises", (req, res, next) => {
  try {
    const exercises = getBreathingExercises();
    res.json({
      success: true,
      count: exercises.length,
      exercises
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /stress/breathing-exercises/:exerciseId
 * Get specific breathing exercise with instructions
 */
stressRouter.get("/breathing-exercises/:exerciseId", (req, res, next) => {
  try {
    const { exerciseId } = req.params;
    const exercise = getBreathingExerciseById(exerciseId);

    if (!exercise) {
      return res.status(404).json({ error: "Breathing exercise not found" });
    }

    const instructions = generateBreathingInstructions(exercise);

    res.json({
      success: true,
      exercise,
      instructions
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /stress/breathing-exercises/recommended
 * Get recommended breathing exercise based on recent stress level
 * Query: userId
 */
stressRouter.get("/breathing-exercises/recommended", requireOwnership("userId"), (req, res, next) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: "userId query parameter is required" });
    }

    const user = getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Get most recent stress log
    const recentLogs = getStressLogsByUserId(userId).slice(-1);
    const recentStressLevel = recentLogs.length > 0 ? recentLogs[0].level : 3; // Default to moderate

    const recommendedExercise = getRecommendedBreathingExercise(recentStressLevel);
    const instructions = generateBreathingInstructions(recommendedExercise);

    res.json({
      success: true,
      recentStressLevel,
      recommended: recommendedExercise,
      instructions,
      message: `Based on your recent stress level (${recentStressLevel}/5), we recommend this exercise.`
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /stress/breathing-exercises/start
 * Start a breathing exercise session
 */
stressRouter.post("/breathing-exercises/start", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId, exerciseId } = req.body;

    if (!userId || !exerciseId) {
      return res.status(400).json({ error: "userId and exerciseId are required" });
    }

    const exercise = getBreathingExerciseById(exerciseId);
    if (!exercise) {
      return res.status(404).json({ error: "Breathing exercise not found" });
    }

    const instructions = generateBreathingInstructions(exercise);

    res.json({
      success: true,
      message: "Breathing exercise started",
      session: {
        exerciseId,
        userId,
        startedAt: new Date().toISOString(),
        exercise,
        instructions
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /stress/breathing-exercises/complete
 * Complete a breathing exercise session
 */
stressRouter.post("/breathing-exercises/complete", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId, exerciseId, duration } = req.body;

    if (!userId || !exerciseId) {
      return res.status(400).json({ error: "userId and exerciseId are required" });
    }

    const exercise = getBreathingExerciseById(exerciseId);
    if (!exercise) {
      return res.status(404).json({ error: "Breathing exercise not found" });
    }

    res.json({
      success: true,
      message: "Breathing exercise completed",
      session: {
        exerciseId,
        userId,
        completedAt: new Date().toISOString(),
        completed: true,
        duration: duration || exercise.duration,
        benefits: exercise.benefits,
        note: "Studies show 60 seconds of breathing drops cortisol by ~15%."
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /stress/stats
 * Get aggregated stress statistics for a user
 * Includes weekly patterns and trigger distribution
 */
stressRouter.get("/stats", requireOwnership("userId"), (req, res, next) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: "userId query parameter is required" });
    }

    const user = getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const logs = getStressLogsByUserId(userId);

    if (logs.length === 0) {
      return res.json({
        userId,
        totalLogs: 0,
        averageLevel: 0,
        weeklyPattern: {},
        triggerDistribution: {}
      });
    }

    // Calculate average stress level
    const averageLevel = logs.reduce((sum, log) => sum + log.level, 0) / logs.length;

    // Weekly pattern: count by day of week
    const weeklyPattern: Record<string, number> = {
      Monday: 0,
      Tuesday: 0,
      Wednesday: 0,
      Thursday: 0,
      Friday: 0,
      Saturday: 0,
      Sunday: 0
    };

    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

    logs.forEach((log) => {
      const date = new Date(log.timestamp);
      const dayName = dayNames[date.getDay()];
      weeklyPattern[dayName] = (weeklyPattern[dayName] || 0) + 1;
    });

    // Trigger distribution
    const triggerDistribution: Record<string, number> = {};

    logs.forEach((log) => {
      if (log.trigger) {
        triggerDistribution[log.trigger] = (triggerDistribution[log.trigger] || 0) + 1;
      }
    });

    // High-stress days (>=4)
    const highStressDays = logs.filter((log) => log.level >= 4).length;

    res.json({
      userId,
      totalLogs: logs.length,
      averageLevel: Math.round(averageLevel * 10) / 10,
      highStressDaysCount: highStressDays,
      weeklyPattern,
      triggerDistribution,
      logsThisWeek: logs.filter((log) => {
        const logDate = new Date(log.timestamp);
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        return logDate >= weekAgo;
      }).length
    });
  } catch (err) {
    next(err);
  }
});

