"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loggingRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../db");
const habitLogSchema = zod_1.z.object({
    userId: zod_1.z.string(),
    date: zod_1.z.string(), // YYYY-MM-DD
    sleepHours: zod_1.z.number().min(0).max(24).optional(),
    sleepQuality: zod_1.z.number().min(1).max(5).optional(),
    feltRested: zod_1.z.boolean().optional(),
    exerciseFrequency: zod_1.z.enum(["none", "light", "moderate", "intense"]).optional(),
    mealQuality: zod_1.z.enum(["poor", "meh", "good", "great"]).optional()
});
exports.loggingRouter = (0, express_1.Router)();
/**
 * POST /logging/daily
 * Save daily habit log
 */
exports.loggingRouter.post("/daily", (req, res, next) => {
    try {
        const parsed = habitLogSchema.parse(req.body);
        // Verify user exists
        const user = (0, db_1.getUserById)(parsed.userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        const log = (0, db_1.createDailyHabitLog)({
            id: `${parsed.userId}-${parsed.date}-${Date.now()}`,
            ...parsed
        });
        res.status(201).json(log);
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /logging/history
 * Get habit logs for a user (with optional date range)
 * Query params: userId, startDate (YYYY-MM-DD), endDate (YYYY-MM-DD)
 */
exports.loggingRouter.get("/history", (req, res, next) => {
    try {
        const userId = req.query.userId;
        const startDate = req.query.startDate || undefined;
        const endDate = req.query.endDate || undefined;
        if (!userId) {
            return res.status(400).json({ error: "userId query parameter is required" });
        }
        const user = (0, db_1.getUserById)(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        let logs;
        if (startDate && endDate) {
            logs = (0, db_1.getDailyHabitLogsByUserIdAndDateRange)(userId, startDate, endDate);
        }
        else {
            logs = (0, db_1.getDailyHabitLogsByUserId)(userId);
        }
        res.json({ userId, count: logs.length, logs });
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /logging/stats
 * Get aggregated statistics for a user
 * Includes streak counting
 */
exports.loggingRouter.get("/stats", (req, res, next) => {
    try {
        const userId = req.query.userId;
        if (!userId) {
            return res.status(400).json({ error: "userId query parameter is required" });
        }
        const user = (0, db_1.getUserById)(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        const logs = (0, db_1.getDailyHabitLogsByUserId)(userId);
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
            }
            else if (i > 0) {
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
    }
    catch (err) {
        next(err);
    }
});
//# sourceMappingURL=loggingRoutes.js.map