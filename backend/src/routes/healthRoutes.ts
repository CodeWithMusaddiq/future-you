/**
 * Health Metrics & Predictions Routes
 * GET /api/health/score - Get Future Score + component scores
 * GET /api/health/breakdown - Detailed breakdown of score calculation
 * GET /api/health/trend - Score trend over time
 * POST /api/health/simulate - Interactive simulator with adjustments
 */

import { Router } from "express";
import { requireAuthStrict, requireOwnership } from "../middlewares/authMiddleware";
import * as db from "../db";
import {
  calculateHealthMetrics,
  createHealthSnapshot,
  calculateSleepScore,
  calculateStressScore,
  calculateExerciseScore,
  calculateNutritionScore
} from "../services/healthScoreService";

export const healthRouter = Router();

// Protect all health endpoints
healthRouter.use(requireAuthStrict);

/**
 * GET /api/health/score
 * Get current Future Score and component metrics
 */
healthRouter.get("/score", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ error: "userId query parameter required" });
    }

    // Get user's data
    const dailyLogs = db.getDailyHabitLogsByUserId(userId);
    const stressLogs = db.getStressLogsByUserId(userId);
    const medicalRecords = db.getMedicalRecordsByUserId(userId);

    // Calculate health metrics
    const metrics = calculateHealthMetrics(dailyLogs, stressLogs, medicalRecords);

    // Create snapshot
    const snapshot = createHealthSnapshot(userId, metrics, 5);

    res.json({
      success: true,
      message: "Health scores calculated",
      data: {
        futureScore: metrics.futureScore,
        components: {
          physicalHealth: metrics.physicalHealth,
          mentalResilience: metrics.mentalResilience,
          energyLevels: metrics.energyLevels
        },
        riskLevel: metrics.riskLevel,
        snapshot
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/health/breakdown
 * Detailed breakdown of how score was calculated
 */
healthRouter.get("/breakdown", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ error: "userId query parameter required" });
    }

    // Get user's data
    const dailyLogs = db.getDailyHabitLogsByUserId(userId);
    const stressLogs = db.getStressLogsByUserId(userId);
    const medicalRecords = db.getMedicalRecordsByUserId(userId);

    // Get component scores
    const recentLog = dailyLogs.length > 0 ? dailyLogs[dailyLogs.length - 1] : null;
    const sleepScore = calculateSleepScore(recentLog?.sleepHours, recentLog?.sleepQuality);
    const stressScore = calculateStressScore(stressLogs);
    const exerciseScore = calculateExerciseScore(dailyLogs);
    const nutritionScore = calculateNutritionScore(dailyLogs);

    res.json({
      success: true,
      message: "Score breakdown",
      data: {
        sleepScore: {
          value: sleepScore,
          basis: recentLog
            ? `${recentLog.sleepHours}h sleep, quality: ${recentLog.sleepQuality}/5`
            : "No sleep data logged yet"
        },
        stressScore: {
          value: stressScore,
          basis: stressLogs.length > 0 ? `Based on last ${stressLogs.length} stress check-ins` : "No stress data logged"
        },
        exerciseScore: {
          value: exerciseScore,
          basis: dailyLogs.length > 0 ? `Exercise frequency over last 7 days` : "No exercise data"
        },
        nutritionScore: {
          value: nutritionScore,
          basis: dailyLogs.length > 0 ? `Meal quality over last 7 days` : "No nutrition data"
        },
        medicalContext: medicalRecords.length > 0 ? `Adjusting for ${medicalRecords.length} medical records` : "No medical context"
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/health/trend
 * Get score trend over time (daily/weekly snapshots)
 */
healthRouter.get("/trend", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId, days } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ error: "userId query parameter required" });
    }

    const dayCount = days ? parseInt(days as string, 10) : 30;

    // Get past snapshots from stored data
    // For MVP, recalculate based on historical habit data
    const snapshots = db.getFutureScoreSnapshotsByUserId(userId);

    // Filter to requested date range
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - dayCount);

    const filtered = snapshots.filter((s) => {
      const snapshotDate = new Date(s.createdAt);
      return snapshotDate >= startDate && snapshotDate <= endDate;
    });

    res.json({
      success: true,
      message: "Score trend",
      period: `Last ${dayCount} days`,
      count: filtered.length,
      data: filtered.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/health/simulate
 * Interactive simulator - adjust habits and see predicted future
 */
healthRouter.post("/simulate", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId, adjustments } = req.body;

    if (!userId) {
      return res.status(400).json({ error: "userId required" });
    }

    // adjustments: { sleepHours?: number, exerciseFrequency?: string, mealQuality?: string }

    // Get user's current data
    const dailyLogs = db.getDailyHabitLogsByUserId(userId);
    const stressLogs = db.getStressLogsByUserId(userId);
    const medicalRecords = db.getMedicalRecordsByUserId(userId);

    // Create adjusted scenario
    const adjustedLogs = dailyLogs.length > 0 ? [...dailyLogs] : [];
    const lastLog = adjustedLogs[adjustedLogs.length - 1];

    if (lastLog && adjustments) {
      // Simulate with adjustments
      const adjusted = {
        ...lastLog,
        sleepHours: adjustments.sleepHours ?? lastLog.sleepHours,
        exerciseFrequency: adjustments.exerciseFrequency ?? lastLog.exerciseFrequency,
        mealQuality: adjustments.mealQuality ?? lastLog.mealQuality
      };

      adjustedLogs[adjustedLogs.length - 1] = adjusted;
    }

    // Calculate current and adjusted metrics
    const currentMetrics = calculateHealthMetrics(dailyLogs, stressLogs, medicalRecords);
    const adjustedMetrics = calculateHealthMetrics(adjustedLogs, stressLogs, medicalRecords);

    res.json({
      success: true,
      message: "Simulation results",
      data: {
        current: {
          futureScore: currentMetrics.futureScore,
          physicalHealth: currentMetrics.physicalHealth,
          mentalResilience: currentMetrics.mentalResilience,
          energyLevels: currentMetrics.energyLevels,
          riskLevel: currentMetrics.riskLevel
        },
        adjusted: {
          futureScore: adjustedMetrics.futureScore,
          physicalHealth: adjustedMetrics.physicalHealth,
          mentalResilience: adjustedMetrics.mentalResilience,
          energyLevels: adjustedMetrics.energyLevels,
          riskLevel: adjustedMetrics.riskLevel
        },
        delta: {
          futureScore: adjustedMetrics.futureScore - currentMetrics.futureScore,
          physicalHealth: adjustedMetrics.physicalHealth - currentMetrics.physicalHealth,
          mentalResilience: adjustedMetrics.mentalResilience - currentMetrics.mentalResilience,
          energyLevels: adjustedMetrics.energyLevels - currentMetrics.energyLevels
        },
        interpretation:
          adjustedMetrics.futureScore > currentMetrics.futureScore
            ? `If you make these changes, your Future Score could improve by ${adjustedMetrics.futureScore - currentMetrics.futureScore} points.`
            : "No significant improvement with these changes"
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/health/projection
 * Get 5, 10, 20 year health projections
 */
healthRouter.get("/projection", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId, years } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ error: "userId query parameter required" });
    }

    const yearsParam = (years as string) || "5";
    const yearsCount = parseInt(yearsParam, 10);

    // Get user's data
    const dailyLogs = db.getDailyHabitLogsByUserId(userId);
    const stressLogs = db.getStressLogsByUserId(userId);
    const medicalRecords = db.getMedicalRecordsByUserId(userId);

    // Calculate current metrics
    const metrics = calculateHealthMetrics(dailyLogs, stressLogs, medicalRecords);

    // For MVP, projection is just current metrics
    // In production, apply decline/improvement rates based on historical data
    const projections = [1, 5, 10, 20].map((year) => {
      // Simple model: decline 5% per decade if unhealthy, improve 2% if healthy
      const ratePerYear = metrics.futureScore >= 70 ? 0.02 : -0.05;
      const projectedScore = Math.round(metrics.futureScore * Math.pow(1 + ratePerYear, year));

      return {
        year,
        futureScore: Math.max(0, Math.min(100, projectedScore)),
        physicalHealth: metrics.physicalHealth,
        mentalResilience: metrics.mentalResilience,
        energyLevels: metrics.energyLevels,
        riskLevel: projectedScore >= 70 ? "low" : projectedScore >= 50 ? "moderate" : "high"
      };
    });

    res.json({
      success: true,
      message: "Health projections",
      data: projections.filter((p) => p.year === yearsCount || yearsParam === "all")
    });
  } catch (error) {
    next(error);
  }
});
