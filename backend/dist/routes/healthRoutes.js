"use strict";
/**
 * Health Metrics & Predictions Routes
 * GET /api/health/score - Get Future Score + component scores
 * GET /api/health/breakdown - Detailed breakdown of score calculation
 * GET /api/health/trend - Score trend over time
 * POST /api/health/simulate - Interactive simulator with adjustments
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
exports.healthRouter = void 0;
const express_1 = require("express");
const authMiddleware_1 = require("../middlewares/authMiddleware");
const db = __importStar(require("../db"));
const healthScoreService_1 = require("../services/healthScoreService");
exports.healthRouter = (0, express_1.Router)();
// Protect all health endpoints
exports.healthRouter.use(authMiddleware_1.requireAuthStrict);
/**
 * GET /api/health/score
 * Get current Future Score and component metrics
 */
exports.healthRouter.get("/score", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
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
        const metrics = (0, healthScoreService_1.calculateHealthMetrics)(dailyLogs, stressLogs, medicalRecords);
        // Create snapshot
        const snapshot = (0, healthScoreService_1.createHealthSnapshot)(userId, metrics, 5);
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/health/breakdown
 * Detailed breakdown of how score was calculated
 */
exports.healthRouter.get("/breakdown", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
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
        const sleepScore = (0, healthScoreService_1.calculateSleepScore)(recentLog?.sleepHours, recentLog?.sleepQuality);
        const stressScore = (0, healthScoreService_1.calculateStressScore)(stressLogs);
        const exerciseScore = (0, healthScoreService_1.calculateExerciseScore)(dailyLogs);
        const nutritionScore = (0, healthScoreService_1.calculateNutritionScore)(dailyLogs);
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/health/trend
 * Get score trend over time (daily/weekly snapshots)
 */
exports.healthRouter.get("/trend", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId, days } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const dayCount = days ? parseInt(days, 10) : 30;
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
    }
    catch (error) {
        next(error);
    }
});
/**
 * POST /api/health/simulate
 * Interactive simulator - adjust habits and see predicted future
 */
exports.healthRouter.post("/simulate", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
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
        const currentMetrics = (0, healthScoreService_1.calculateHealthMetrics)(dailyLogs, stressLogs, medicalRecords);
        const adjustedMetrics = (0, healthScoreService_1.calculateHealthMetrics)(adjustedLogs, stressLogs, medicalRecords);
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
                interpretation: adjustedMetrics.futureScore > currentMetrics.futureScore
                    ? `If you make these changes, your Future Score could improve by ${adjustedMetrics.futureScore - currentMetrics.futureScore} points.`
                    : "No significant improvement with these changes"
            }
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/health/projection
 * Get 5, 10, 20 year health projections
 */
exports.healthRouter.get("/projection", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId, years } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const yearsParam = years || "5";
        const yearsCount = parseInt(yearsParam, 10);
        // Get user's data
        const dailyLogs = db.getDailyHabitLogsByUserId(userId);
        const stressLogs = db.getStressLogsByUserId(userId);
        const medicalRecords = db.getMedicalRecordsByUserId(userId);
        // Calculate current metrics
        const metrics = (0, healthScoreService_1.calculateHealthMetrics)(dailyLogs, stressLogs, medicalRecords);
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
    }
    catch (error) {
        next(error);
    }
});
//# sourceMappingURL=healthRoutes.js.map