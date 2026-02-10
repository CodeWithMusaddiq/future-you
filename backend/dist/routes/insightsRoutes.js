"use strict";
/**
 * Insights & Recommendations Routes
 * GET /api/insights/patterns - Get detected patterns
 * GET /api/insights/compound-effects - Get compound effect analysis
 * GET /api/insights/weekly - Weekly summary with patterns
 * GET /api/insights/monthly - Monthly summary with trends
 * GET /api/recommendations/experiments - Get suggested experiments
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.insightsRouter = void 0;
const express_1 = require("express");
const authMiddleware_1 = require("../middlewares/authMiddleware");
const db = __importStar(require("../db"));
const patternDetectionService_1 = require("../services/patternDetectionService");
const recommendationsService_1 = require("../services/recommendationsService");
const healthScoreService_1 = require("../services/healthScoreService");
exports.insightsRouter = (0, express_1.Router)();
// Protect insights endpoints
exports.insightsRouter.use(authMiddleware_1.requireAuthStrict);
// Helper to safely get user and return 404 if not found
function requireUser(userId) {
    const user = db.getUserById(userId);
    if (!user)
        throw { statusCode: 404, message: "User not found" };
    return user;
}
/**
 * GET /insights/compound-patterns
 * Detect compound patterns between sleep, stress, and nutrition
 * Query: userId
 */
exports.insightsRouter.get("/compound-patterns", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const userId = req.query.userId;
        if (!userId) {
            return res.status(400).json({ error: "userId query parameter is required" });
        }
        try {
            requireUser(userId);
        }
        catch (err) {
            return res.status(404).json({ error: "User not found" });
        }
        const habits = db.getDailyHabitLogsByUserId(userId);
        const stressLogs = db.getStressLogsByUserId(userId);
        // Use last 30 days of data
        const recent30DaysAgo = new Date();
        recent30DaysAgo.setDate(recent30DaysAgo.getDate() - 30);
        const recentHabits = habits.filter((h) => new Date(h.date) >= recent30DaysAgo);
        const recentStress = stressLogs.filter((s) => new Date(s.timestamp) >= recent30DaysAgo);
        const { patterns, compoundEffect } = (0, patternDetectionService_1.detectAllPatterns)(recentHabits, recentStress);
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
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /insights/weekly-summary
 * Get weekly aggregated stats and insights
 * Query: userId
 */
exports.insightsRouter.get("/weekly-summary", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const userId = req.query.userId;
        if (!userId) {
            return res.status(400).json({ error: "userId query parameter is required" });
        }
        try {
            requireUser(userId);
        }
        catch (err) {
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
        const metrics = (0, healthScoreService_1.calculateHealthMetrics)(weekHabits, weekStress, medical);
        const futureSnapshot = metrics;
        // Detect patterns
        const { patterns, compoundEffect } = (0, patternDetectionService_1.detectAllPatterns)(weekHabits, weekStress);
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
                worstStressDay: weekStress.length > 0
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
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /insights/advice
 * Get personalized advice based on current data
 * Query: userId
 */
exports.insightsRouter.get("/advice", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const userId = req.query.userId;
        if (!userId) {
            return res.status(400).json({ error: "userId query parameter is required" });
        }
        try {
            requireUser(userId);
        }
        catch (err) {
            return res.status(404).json({ error: "User not found" });
        }
        const habits = db.getDailyHabitLogsByUserId(userId);
        const stressLogs = db.getStressLogsByUserId(userId);
        const medical = db.getMedicalRecordsByUserId(userId);
        // Calculate current scores
        const recentHabits = habits.slice(-30);
        const recentStress = stressLogs.slice(-50);
        const futureSnapshot = (0, healthScoreService_1.calculateHealthMetrics)(recentHabits, recentStress, medical);
        const adviceList = [];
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
        const { patterns, compoundEffect } = (0, patternDetectionService_1.detectAllPatterns)(recentHabits, recentStress);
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
                const tags = m.structuredFindings?.["tags"] || [];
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
    }
    catch (err) {
        next(err);
    }
});
// Helper: Build recommendation text from pattern
function buildPatternRecommendation(pattern) {
    const parts = [];
    parts.push(`Detected ${pattern.type === "positive_cycle" ? "positive" : "negative"} cycle: ${pattern.description}`);
    parts.push(`This compounds to a ${pattern.riskMultiplier.toFixed(1)}x effect on your health risk.`);
    parts.push(`The highest impact change would be to improve: ${pattern.leveragePoint}`);
    if (pattern.evidence.shortSleepHighStressDays > 0) {
        parts.push(`We observed ${pattern.evidence.shortSleepHighStressDays} days where poor sleep and high stress coincided.`);
    }
    if (pattern.evidence.junkFoodOnStressDays > 0) {
        parts.push(`On high-stress days, you tend to eat poorly (observed ${pattern.evidence.junkFoodOnStressDays} times).`);
    }
    return parts.join(" ");
}
/**
 * GET /api/insights/patterns
 * Detect and return patterns in user's habits
 */
exports.insightsRouter.get("/patterns-v2", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const habitLogs = db.getDailyHabitLogsByUserId(userId);
        const stressLogs = db.getStressLogsByUserId(userId);
        const { patterns, compoundEffect } = (0, patternDetectionService_1.detectAllPatterns)(habitLogs, stressLogs);
        res.json({
            success: true,
            message: `Detected ${patterns.length} pattern(s)`,
            count: patterns.length,
            data: {
                patterns,
                compoundEffect
            }
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/insights/recommendations/experiments
 * Get suggested experiments based on user's data
 */
exports.insightsRouter.get("/recommendations/experiments", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const habitLogs = db.getDailyHabitLogsByUserId(userId);
        const experiments = db.getExperimentsByUserId(userId);
        const { patterns } = (0, patternDetectionService_1.detectAllPatterns)(habitLogs, db.getStressLogsByUserId(userId));
        const suggestion = (0, recommendationsService_1.suggestExperimentByWeakestArea)(habitLogs, experiments);
        const nextAction = (0, recommendationsService_1.getNextRecommendedAction)(habitLogs, experiments, patterns[0]?.description);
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/recommendations/next-action
 * Simple "what should you do next" endpoint
 */
exports.insightsRouter.get("/recommendations/next-action", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const habitLogs = db.getDailyHabitLogsByUserId(userId);
        const experiments = db.getExperimentsByUserId(userId);
        const { compoundEffect } = (0, patternDetectionService_1.detectAllPatterns)(habitLogs, db.getStressLogsByUserId(userId));
        let action = "";
        if (habitLogs.length === 0) {
            action = "🎯 Start by logging your first habit check-in (sleep, exercise, meals, stress)";
        }
        else if (experiments.length === 0) {
            action = "🧪 Try your first experiment to create your first positive change";
        }
        else if (compoundEffect) {
            action = `⚡ Break your compound cycle: ${compoundEffect.breakingPoint}`;
        }
        else {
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
    }
    catch (error) {
        next(error);
    }
});
//# sourceMappingURL=insightsRoutes.js.map