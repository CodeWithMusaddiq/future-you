import { Router } from "express";
import { z } from "zod";

import {
  createDailyHabitLog,
  getDailyHabitLogsByUserId,
  getDailyHabitLogsByUserIdAndDateRange,
  getUserById
} from "../db";

const habitLogSchema = z.object({
  userId: z.string(),
  date: z.string(), // YYYY-MM-DD
  sleepHours: z.number().min(0).max(24).optional(),
  sleepQuality: z.number().min(1).max(5).optional(),
  feltRested: z.boolean().optional(),
  exerciseFrequency: z.enum(["none", "light", "moderate", "intense"]).optional(),
  mealQuality: z.enum(["poor", "meh", "good", "great"]).optional()
});

export const loggingRouter = Router();

/**
 * POST /logging/daily
 * Save daily habit log
 */
loggingRouter.post("/daily", (req, res, next) => {
  try {
    const parsed = habitLogSchema.parse(req.body);

    // Verify user exists
    const user = getUserById(parsed.userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const log = createDailyHabitLog({
      id: `${parsed.userId}-${parsed.date}-${Date.now()}`,
      ...parsed
    });

    res.status(201).json(log);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /logging/history
 * Get habit logs for a user (with optional date range)
 * Query params: userId, startDate (YYYY-MM-DD), endDate (YYYY-MM-DD)
 */
loggingRouter.get("/history", (req, res, next) => {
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
      logs = getDailyHabitLogsByUserIdAndDateRange(userId, startDate, endDate);
    } else {
      logs = getDailyHabitLogsByUserId(userId);
    }

    res.json({ userId, count: logs.length, logs });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /logging/stats
 * Get aggregated statistics for a user
 * Includes streak counting
 */
loggingRouter.get("/stats", (req, res, next) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: "userId query parameter is required" });
    }

    const user = getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const logs = getDailyHabitLogsByUserId(userId);

    if (logs.length === 0) {
      return res.json({
        userId,
        totalLogs: 0,
        streak: 0,
        lastLog: null,
        averageSleep: 0,
        averageStress: 0
      });
    }

    // Sort by date descending
    const sortedLogs = [...logs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    // Calculate streak
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < 365; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(checkDate.getDate() - i);
      const dateStr = checkDate.toISOString().slice(0, 10);
      const hasLog = sortedLogs.some((log) => log.date === dateStr);
      if (hasLog) {
        streak++;
      } else if (i > 0) {
        break;
      }
    }

    // Calculate averages
    const avgSleep = logs.reduce((sum, log) => sum + (log.sleepHours ?? 0), 0) / logs.length;

    res.json({
      userId,
      totalLogs: logs.length,
      streak,
      lastLog: sortedLogs[0],
      averageSleep: Math.round(avgSleep * 10) / 10,
      logsThisWeek: logs.filter((log) => {
        const logDate = new Date(log.date);
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        return logDate >= weekAgo;
      }).length
    });
  } catch (err) {
    next(err);
  }
});

