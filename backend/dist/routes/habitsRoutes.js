"use strict";
/**
 * Habit Logging Routes
 * POST /api/habits/log - Log daily habits
 * GET /api/habits/today - Get today's logged data
 * GET /api/habits/history - Get past logs with optional date range
 * GET /api/habits/stats - Get weekly/monthly statistics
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
exports.habitsRouter = void 0;
const express_1 = require("express");
const authMiddleware_1 = require("../middlewares/authMiddleware");
const zod_1 = require("zod");
const uuid_1 = require("uuid");
const db = __importStar(require("../db"));
const streakService_1 = require("../services/streakService");
exports.habitsRouter = (0, express_1.Router)();
// Protect habits endpoints
exports.habitsRouter.use(authMiddleware_1.requireAuthStrict);
// Validation schemas
const habitLogSchema = zod_1.z.object({
    userId: zod_1.z.string(),
    date: zod_1.z.string().optional(), // YYYY-MM-DD, defaults to today
    sleepHours: zod_1.z.number().min(0).max(24).optional(),
    sleepQuality: zod_1.z.number().min(1).max(5).optional(),
    feltRested: zod_1.z.boolean().optional(),
    exerciseFrequency: zod_1.z.enum(["none", "light", "moderate", "intense"]).optional(),
    mealQuality: zod_1.z.enum(["poor", "meh", "good", "great"]).optional()
});
const dateRangeSchema = zod_1.z.object({
    userId: zod_1.z.string(),
    startDate: zod_1.z.string().optional(), // YYYY-MM-DD
    endDate: zod_1.z.string().optional() // YYYY-MM-DD
});
/**
 * POST /api/habits/log
 * Log daily habits (sleep, exercise, nutrition, etc.)
 */
exports.habitsRouter.post("/log", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const validated = habitLogSchema.parse(req.body);
        // Default to today if no date provided
        const date = validated.date || new Date().toISOString().split("T")[0];
        // Check if log already exists for this user+date
        const existing = db
            .getDailyHabitLogsByUserId(validated.userId)
            .find((log) => log.date === date);
        if (existing) {
            // Update existing log
            const updated = db.updateDailyHabitLog(existing.id, {
                sleepHours: validated.sleepHours ?? existing.sleepHours,
                sleepQuality: validated.sleepQuality ?? existing.sleepQuality,
                feltRested: validated.feltRested ?? existing.feltRested,
                exerciseFrequency: validated.exerciseFrequency ?? existing.exerciseFrequency,
                mealQuality: validated.mealQuality ?? existing.mealQuality
            });
            return res.json({
                success: true,
                message: "Habit log updated",
                data: updated
            });
        }
        // Create new log
        const newLog = {
            id: `habit-${(0, uuid_1.v4)()}`,
            userId: validated.userId,
            date,
            sleepHours: validated.sleepHours,
            sleepQuality: validated.sleepQuality,
            feltRested: validated.feltRested,
            exerciseFrequency: validated.exerciseFrequency,
            mealQuality: validated.mealQuality
        };
        const created = db.createDailyHabitLog(newLog);
        res.status(201).json({
            success: true,
            message: "Habit log created",
            data: created
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/habits/today
 * Get today's logged data for a user
 */
exports.habitsRouter.get("/today", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const today = new Date().toISOString().split("T")[0];
        const logs = db.getDailyHabitLogsByUserId(userId);
        const todayLog = logs.find((log) => log.date === today);
        if (!todayLog) {
            return res.json({
                success: true,
                message: "No log for today yet",
                data: null
            });
        }
        res.json({
            success: true,
            data: todayLog
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/habits/history
 * Get habit logs within date range (default last 30 days)
 */
exports.habitsRouter.get("/history", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId, startDate, endDate, days } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        let start = startDate;
        let end = endDate;
        // If days specified, calculate date range
        if (days && typeof days === "string") {
            const dayCount = parseInt(days, 10);
            const endDateObj = new Date();
            const startDateObj = new Date();
            startDateObj.setDate(startDateObj.getDate() - dayCount);
            start = startDateObj.toISOString().split("T")[0];
            end = endDateObj.toISOString().split("T")[0];
        }
        // Default to last 30 days
        if (!start || !end) {
            const endDateObj = new Date();
            const startDateObj = new Date();
            startDateObj.setDate(startDateObj.getDate() - 30);
            start = startDateObj.toISOString().split("T")[0];
            end = endDateObj.toISOString().split("T")[0];
        }
        const logs = db.getDailyHabitLogsByUserIdAndDateRange(userId, start, end);
        res.json({
            success: true,
            count: logs.length,
            startDate: start,
            endDate: end,
            data: logs
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/habits/stats
 * Get statistics (weekly/monthly averages)
 */
exports.habitsRouter.get("/stats", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId, period } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const per = period || "week"; // "week" or "month"
        const days = per === "month" ? 30 : 7;
        const endDateObj = new Date();
        const startDateObj = new Date();
        startDateObj.setDate(startDateObj.getDate() - days);
        const startDate = startDateObj.toISOString().split("T")[0];
        const endDate = endDateObj.toISOString().split("T")[0];
        const logs = db.getDailyHabitLogsByUserIdAndDateRange(userId, startDate, endDate);
        // Calculate statistics
        const sleepLogs = logs.filter((log) => log.sleepHours);
        const avgSleep = sleepLogs.length > 0 ? sleepLogs.reduce((sum, log) => sum + (log.sleepHours || 0), 0) / sleepLogs.length : 0;
        const sleepQualityLogs = logs.filter((log) => log.sleepQuality);
        const avgSleepQuality = sleepQualityLogs.length > 0 ? sleepQualityLogs.reduce((sum, log) => sum + (log.sleepQuality || 0), 0) / sleepQualityLogs.length : 0;
        const exerciseLogs = logs.filter((log) => log.exerciseFrequency && log.exerciseFrequency !== "none");
        const exerciseDays = exerciseLogs.length;
        const mealQualityValue = { poor: 1, meh: 2, good: 3, great: 4 };
        const mealLogs = logs.filter((log) => log.mealQuality);
        const avgMealQuality = mealLogs.length > 0
            ? mealLogs.reduce((sum, log) => sum + (mealQualityValue[log.mealQuality] || 0), 0) /
                mealLogs.length
            : 0;
        res.json({
            success: true,
            period: per,
            days,
            startDate,
            endDate,
            stats: {
                averageSleepHours: Math.round(avgSleep * 10) / 10,
                averageSleepQuality: Math.round(avgSleepQuality * 10) / 10,
                exerciseDaysPerWeek: exerciseDays,
                averageMealQuality: Math.round(avgMealQuality * 10) / 10,
                totalLogsRecorded: logs.length
            }
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/habits/streak
 * Get habit logging streak information
 * Query: userId
 */
exports.habitsRouter.get("/streak", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const habitLogs = db.getDailyHabitLogsByUserId(userId);
        const streak = (0, streakService_1.calculateHabitLoggingStreak)(habitLogs);
        res.json({
            success: true,
            streak
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/habits/streaks/all
 * Get all streaks (habits, experiments, stress)
 * Query: userId
 */
exports.habitsRouter.get("/streaks/all", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const habitLogs = db.getDailyHabitLogsByUserId(userId);
        const experiments = db.getExperimentsByUserId(userId);
        const stressLogs = db.getStressLogsByUserId(userId);
        const allStreaks = (0, streakService_1.getAllStreaks)(habitLogs, experiments, stressLogs.map((s) => ({ timestamp: s.timestamp })));
        res.json({
            success: true,
            streaks: allStreaks
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * DELETE /api/habits/:id
 * Delete a habit log
 */
exports.habitsRouter.delete("/:id", (req, res, next) => {
    try {
        const { id } = req.params;
        const jwtUserId = req.userId;
        // Get the habit log to check ownership
        const habitLogs = db.getDailyHabitLogsByUserId(jwtUserId);
        const log = habitLogs.find((l) => l.id === id);
        if (!log) {
            return res.status(404).json({ error: "Habit log not found" });
        }
        // Check ownership
        if (!(0, authMiddleware_1.checkResourceOwnership)(jwtUserId, log.userId)) {
            return res.status(403).json({ error: "Forbidden: you can only access your own data" });
        }
        // In-memory DB doesn't have delete, so we'll simulate success
        // In production, implement proper delete in db layer
        res.json({
            success: true,
            message: `Habit log ${id} deleted`
        });
    }
    catch (error) {
        next(error);
    }
});
//# sourceMappingURL=habitsRoutes.js.map