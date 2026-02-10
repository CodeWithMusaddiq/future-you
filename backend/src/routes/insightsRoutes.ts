/**
 * Insights & Recommendations Routes
 * GET /api/insights/patterns - Get detected patterns
 * GET /api/insights/compound-effects - Get compound effect analysis
 * GET /api/insights/weekly - Weekly summary with patterns
 * GET /api/insights/monthly - Monthly summary with trends
 * GET /api/recommendations/experiments - Get suggested experiments
 */

import { Router } from "express";
import { requireAuthStrict, requireOwnership } from "../middlewares/authMiddleware";
import * as db from "../db";
import { detectAllPatterns } from "../services/patternDetectionService";
import { suggestExperimentByWeakestArea, getNextRecommendedAction } from "../services/recommendationsService";
import { calculateHealthMetrics } from "../services/healthScoreService";

export const insightsRouter = Router();

// Protect insights endpoints
insightsRouter.use(requireAuthStrict);

// Helper to safely get user and return 404 if not found
function requireUser(userId: string) {
  const user = db.getUserById(userId);
  if (!user) throw { statusCode: 404, message: "User not found" };
  return user;
}

/**
 * GET /insights/compound-patterns
 * Detect compound patterns between sleep, stress, and nutrition
 * Query: userId
 */
insightsRouter.get("/compound-patterns", requireOwnership("userId"), (req, res, next) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: "userId query parameter is required" });
    }

    try {
      requireUser(userId);
    } catch (err) {
      return res.status(404).json({ error: "User not found" });
    }

    const habits = db.getDailyHabitLogsByUserId(userId);
    const stressLogs = db.getStressLogsByUserId(userId);

    // Use last 30 days of data
    const recent30DaysAgo = new Date();
    recent30DaysAgo.setDate(recent30DaysAgo.getDate() - 30);

    const recentHabits = habits.filter((h) => new Date(h.date) >= recent30DaysAgo);
    const recentStress = stressLogs.filter((s) => new Date(s.timestamp) >= recent30DaysAgo);

    const { patterns, compoundEffect } = detectAllPatterns(recentHabits, recentStress);

    if (!patterns.length && !compoundEffect) {
      return res.json({
        detected: false,
        message: "No significant patterns detected yet. Keep logging to surface insights.",
        pattern: null
      });
    }

    res.json({
      detected: true,
      patterns,
      compoundEffect,
      recommendation: compoundEffect ? `Start with: ${compoundEffect.breakingPoint}` : patterns[0]?.suggestedAction || null
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /insights/weekly-summary
 * Get weekly aggregated stats and insights
 * Query: userId
 */
insightsRouter.get("/weekly-summary", requireOwnership("userId"), (req, res, next) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: "userId query parameter is required" });
    }

    try {
      requireUser(userId);
    } catch (err) {
      return res.status(404).json({ error: "User not found" });
    }

    // Get last 7 days
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const today = new Date();

    const weekHabits = db.getDailyHabitLogsByUserId(userId).filter((h) => {
      const hDate = new Date(h.date);
      return hDate >= weekAgo && hDate <= today;
    });

    const weekStress = db.getStressLogsByUserId(userId).filter((s) => {
      const sDate = new Date(s.timestamp);
      return sDate >= weekAgo && sDate <= today;
    });

    const medical = db.getMedicalRecordsByUserId(userId);

    // Calculate week stats
    const avgSleep = weekHabits.length
      ? weekHabits.reduce((sum, h) => sum + (h.sleepHours ?? 0), 0) / weekHabits.length
      : 0;

    const avgStress = weekStress.length ? weekStress.reduce((sum, s) => sum + s.level, 0) / weekStress.length : 0;

    // Get future score

    const metrics = calculateHealthMetrics(weekHabits, weekStress, medical);
    const futureSnapshot = metrics;

    // Detect patterns
    const { patterns, compoundEffect } = detectAllPatterns(weekHabits, weekStress);

    res.json({
      week: {
        startDate: weekAgo.toISOString().slice(0, 10),
        endDate: today.toISOString().slice(0, 10),
        logsCount: weekHabits.length,
        stressCheckInsCount: weekStress.length
      },
      statistics: {
        averageSleep: Math.round(avgSleep * 10) / 10,
        averageStress: Math.round(avgStress * 10) / 10,
        bestSleepDay: weekHabits.sort((a, b) => (b.sleepHours ?? 0) - (a.sleepHours ?? 0))[0]?.date || null,
        worstStressDay:
          weekStress.length > 0
            ? weekStress.sort((a, b) => b.level - a.level)[0]?.timestamp.slice(0, 10) || null
            : null
      },
      futureScore: {
        physical: futureSnapshot.physicalHealth,
        mental: futureSnapshot.mentalResilience,
        energy: futureSnapshot.energyLevels,
        riskLevel: futureSnapshot.riskLevel
      },
      patterns: patterns.length > 0 ? { detected: true, patterns } : { detected: false, compoundEffect }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /insights/advice
 * Get personalized advice based on current data
 * Query: userId
 */
insightsRouter.get("/advice", requireOwnership("userId"), (req, res, next) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: "userId query parameter is required" });
    }

    try {
      requireUser(userId);
    } catch (err) {
      return res.status(404).json({ error: "User not found" });
    }

    const habits = db.getDailyHabitLogsByUserId(userId);
    const stressLogs = db.getStressLogsByUserId(userId);
    const medical = db.getMedicalRecordsByUserId(userId);

    // Calculate current scores
    const recentHabits = habits.slice(-30);
    const recentStress = stressLogs.slice(-50);

    const futureSnapshot = calculateHealthMetrics(recentHabits, recentStress, medical);

    const adviceList: Array<{ priority: number; title: string; description: string }> = [];

    // Identify lowest score and provide advice
    const scores = {
      physical: futureSnapshot.physicalHealth,
      mental: futureSnapshot.mentalResilience,
      energy: futureSnapshot.energyLevels
    };

    const lowestScore = Object.entries(scores).sort(([, a], [, b]) => a - b)[0];

    if (lowestScore[1] < 50) {
      adviceList.push({
        priority: 1,
        title: `Improve ${lowestScore[0]} health`,
        description: `Your ${lowestScore[0]} score is low (${Math.round(lowestScore[1])}). Focus on sleep quality and stress reduction.`
      });
    }

    // Check for compound patterns
    const { patterns, compoundEffect } = detectAllPatterns(recentHabits, recentStress);
    if (compoundEffect) {
      adviceList.push({
        priority: 1,
        title: "Break the negative cycle",
        description: `We detected a compound pattern (${compoundEffect.cycle}). Start with: ${compoundEffect.breakingPoint}`
      });
    }

    // Medical context advice
    if (medical.length > 0) {
      const hasPreDiabetic = medical.some((m) => {
        const tags = (m.structuredFindings?.["tags"] as string[]) || [];
        return tags.includes("pre-diabetic") || (m.summary || "").toLowerCase().includes("pre-diabetic");
      });

      if (hasPreDiabetic) {
        adviceList.push({
          priority: 2,
          title: "Manage pre-diabetes risk",
          description: "Your medical records show pre-diabetic markers. Improving sleep and exercise can reduce diabetes risk by up to 50%."
        });
      }
    }

    // Default advice if no critical issues
    if (adviceList.length === 0) {
      adviceList.push({
        priority: 3,
        title: "Keep up the momentum",
        description: "Your health metrics are looking good. Maintain consistency in your habits to sustain progress."
      });
    }

    res.json({
      userId,
      futureScore: futureSnapshot.physicalHealth,
      advice: adviceList.sort((a, b) => a.priority - b.priority)
    });
  } catch (err) {
    next(err);
  }
});

// Helper: Build recommendation text from pattern
function buildPatternRecommendation(pattern: any): string {
  const parts: string[] = [];

  parts.push(`Detected ${pattern.type === "positive_cycle" ? "positive" : "negative"} cycle: ${pattern.description}`);
  parts.push(
    `This compounds to a ${pattern.riskMultiplier.toFixed(1)}x effect on your health risk.`
  );
  parts.push(
    `The highest impact change would be to improve: ${pattern.leveragePoint}`
  );

  if (pattern.evidence.shortSleepHighStressDays > 0) {
    parts.push(
      `We observed ${pattern.evidence.shortSleepHighStressDays} days where poor sleep and high stress coincided.`
    );
  }
  if (pattern.evidence.junkFoodOnStressDays > 0) {
    parts.push(
      `On high-stress days, you tend to eat poorly (observed ${pattern.evidence.junkFoodOnStressDays} times).`
    );
  }

  return parts.join(" ");
}

/**
 * GET /api/insights/patterns
 * Detect and return patterns in user's habits
 */
insightsRouter.get("/patterns-v2", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ error: "userId query parameter required" });
    }

    const habitLogs = db.getDailyHabitLogsByUserId(userId);
    const stressLogs = db.getStressLogsByUserId(userId);

    const { patterns, compoundEffect } = detectAllPatterns(habitLogs, stressLogs);

    res.json({
      success: true,
      message: `Detected ${patterns.length} pattern(s)`,
      count: patterns.length,
      data: {
        patterns,
        compoundEffect
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/insights/recommendations/experiments
 * Get suggested experiments based on user's data
 */
insightsRouter.get("/recommendations/experiments", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ error: "userId query parameter required" });
    }

    const habitLogs = db.getDailyHabitLogsByUserId(userId);
    const experiments = db.getExperimentsByUserId(userId);
    const { patterns } = detectAllPatterns(habitLogs, db.getStressLogsByUserId(userId));

    const suggestion = suggestExperimentByWeakestArea(habitLogs, experiments);
    const nextAction = getNextRecommendedAction(habitLogs, experiments, patterns[0]?.description);

    res.json({
      success: true,
      message: "Personalized experiment recommendations",
      data: {
        suggestion: nextAction || suggestion,
        reasoning: nextAction
          ? "Based on your detected patterns"
          : "Based on your habits and progress",
        difficulty: nextAction?.difficulty || "easy"
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/recommendations/next-action
 * Simple "what should you do next" endpoint
 */
insightsRouter.get("/recommendations/next-action", requireOwnership("userId"), (req, res, next) => {
  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({ error: "userId query parameter required" });
    }

    const habitLogs = db.getDailyHabitLogsByUserId(userId);
    const experiments = db.getExperimentsByUserId(userId);
    const { compoundEffect } = detectAllPatterns(habitLogs, db.getStressLogsByUserId(userId));

    let action = "";

    if (habitLogs.length === 0) {
      action = "🎯 Start by logging your first habit check-in (sleep, exercise, meals, stress)";
    } else if (experiments.length === 0) {
      action = "🧪 Try your first experiment to create your first positive change";
    } else if (compoundEffect) {
      action = `⚡ Break your compound cycle: ${compoundEffect.breakingPoint}`;
    } else {
      action = "🔄 Keep logging habits daily to discover more personalized insights";
    }

    res.json({
      success: true,
      message: "Next recommended action",
      data: {
        action,
        priority: habitLogs.length === 0 ? "high" : "medium"
      }
    });
  } catch (error) {
    next(error);
  }
});

