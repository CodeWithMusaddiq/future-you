"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.experimentsRouter = void 0;
const express_1 = require("express");
const authMiddleware_1 = require("../middlewares/authMiddleware");
const zod_1 = require("zod");
const db_1 = require("../db");
const futureSimulatorService_1 = require("../services/futureSimulatorService");
const compoundPatternService_1 = require("../services/compoundPatternService");
const experimentSchema = zod_1.z.object({
    userId: zod_1.z.string(),
    name: zod_1.z.string(),
    description: zod_1.z.string(),
    focusHabit: zod_1.z.enum(["sleep", "stress", "exercise", "nutrition", "other"]),
    targetChange: zod_1.z.string(),
    hypothesis: zod_1.z.string(),
    startDate: zod_1.z.string(),
    endDate: zod_1.z.string().optional(),
    status: zod_1.z.enum(["planned", "running", "completed", "cancelled"]).default("planned"),
    predictedImpact: zod_1.z
        .object({
        futureScoreDelta: zod_1.z.number().optional(),
        stressDropPercent: zod_1.z.number().optional()
    })
        .default({})
});
// Schema for experiment results
const experimentResultsSchema = zod_1.z.object({
    actualImpact: zod_1.z.object({
        futureScoreDelta: zod_1.z.number().optional(),
        stressDropPercent: zod_1.z.number().optional()
    })
});
exports.experimentsRouter = (0, express_1.Router)();
// Protect all experiments endpoints
exports.experimentsRouter.use(authMiddleware_1.requireAuthStrict);
/**
 * POST /experiments/start
 * Start a new experiment
 */
exports.experimentsRouter.post("/start", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const parsed = experimentSchema.parse(req.body);
        const user = (0, db_1.getUserById)(parsed.userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        const experiment = (0, db_1.createExperiment)({
            id: `exp-${parsed.userId}-${Date.now()}`,
            ...parsed,
            status: "running"
        });
        res.status(201).json(experiment);
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /experiments/list
 * Get all experiments for a user
 * Query: userId
 */
exports.experimentsRouter.get("/list", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const userId = req.query.userId;
        if (!userId) {
            return res.status(400).json({ error: "userId query parameter is required" });
        }
        const user = (0, db_1.getUserById)(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        const experiments = (0, db_1.getExperimentsByUserId)(userId);
        res.json({ userId, count: experiments.length, experiments });
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /experiments/:experimentId
 * Get a specific experiment
 */
exports.experimentsRouter.get("/:experimentId", (req, res, next) => {
    try {
        const { experimentId } = req.params;
        const jwtUserId = req.userId;
        const experiment = (0, db_1.getExperimentById)(experimentId);
        if (!experiment) {
            return res.status(404).json({ error: "Experiment not found" });
        }
        // Check ownership
        if (experiment.userId !== jwtUserId) {
            return res.status(403).json({ error: "Forbidden: you can only access your own data" });
        }
        res.json(experiment);
    }
    catch (err) {
        next(err);
    }
});
/**
 * PATCH /experiments/:experimentId
 * Update experiment status or log daily progress
 */
exports.experimentsRouter.patch("/:experimentId", (req, res, next) => {
    try {
        const { experimentId } = req.params;
        const { status, daysCompleted } = req.body;
        const jwtUserId = req.userId;
        const experiment = (0, db_1.getExperimentById)(experimentId);
        if (!experiment) {
            return res.status(404).json({ error: "Experiment not found" });
        }
        // Check ownership
        if (experiment.userId !== jwtUserId) {
            return res.status(403).json({ error: "Forbidden: you can only access your own data" });
        }
        const updates = {};
        if (status)
            updates.status = status;
        const updated = (0, db_1.updateExperiment)(experimentId, updates);
        res.json(updated);
    }
    catch (err) {
        next(err);
    }
});
/**
 * POST /experiments/:experimentId/log-day
 * Log a day of the experiment (success or failure)
 */
exports.experimentsRouter.post("/:experimentId/log-day", (req, res, next) => {
    try {
        const { experimentId } = req.params;
        const { completed } = req.body;
        const jwtUserId = req.userId;
        const experiment = (0, db_1.getExperimentById)(experimentId);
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
        const updated = (0, db_1.updateExperiment)(experimentId, {
            status: experiment.status
        });
        res.json({ experimentId, dailyLog: { completed, logged: true } });
    }
    catch (err) {
        next(err);
    }
});
/**
 * POST /experiments/:experimentId/complete
 * Complete experiment and calculate results
 */
exports.experimentsRouter.post("/:experimentId/complete", (req, res, next) => {
    try {
        const { experimentId } = req.params;
        const jwtUserId = req.userId;
        const experiment = (0, db_1.getExperimentById)(experimentId);
        if (!experiment) {
            return res.status(404).json({ error: "Experiment not found" });
        }
        // Check ownership
        if (experiment.userId !== jwtUserId) {
            return res.status(403).json({ error: "Forbidden: you can only access your own data" });
        }
        const user = (0, db_1.getUserById)(experiment.userId);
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
        const beforeHabits = (0, db_1.getDailyHabitLogsByUserIdAndDateRange)(experiment.userId, beforeStart.toISOString().slice(0, 10), beforeEndDate.toISOString().slice(0, 10));
        const beforeStress = (0, db_1.getStressLogsByUserIdAndDateRange)(experiment.userId, beforeStart.toISOString().slice(0, 10), beforeEndDate.toISOString().slice(0, 10));
        // Get data after experiment
        const afterHabits = (0, db_1.getDailyHabitLogsByUserIdAndDateRange)(experiment.userId, startDate, endDate);
        const afterStress = (0, db_1.getStressLogsByUserIdAndDateRange)(experiment.userId, startDate, endDate);
        const medical = (0, db_1.getMedicalRecordsByUserId)(experiment.userId);
        // Calculate before score
        const beforeSnapshot = (0, futureSimulatorService_1.simulateFuture)({
            userId: experiment.userId,
            horizonYears: 5,
            habitsWindow: { habits: beforeHabits, stress: beforeStress },
            medicalRecords: medical
        });
        // Calculate after score
        const afterSnapshot = (0, futureSimulatorService_1.simulateFuture)({
            userId: experiment.userId,
            horizonYears: 5,
            habitsWindow: { habits: afterHabits, stress: afterStress },
            medicalRecords: medical
        });
        const futureDelta = afterSnapshot.physicalHealth - beforeSnapshot.physicalHealth;
        const stressDropPercent = beforeStress.length > 0
            ? ((beforeStress.reduce((sum, s) => sum + s.level, 0) / beforeStress.length -
                afterStress.reduce((sum, s) => sum + s.level, 0) / afterStress.length) /
                (beforeStress.reduce((sum, s) => sum + s.level, 0) / beforeStress.length)) *
                100
            : 0;
        const updated = (0, db_1.updateExperiment)(experimentId, {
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
            outcome: generateOutcome(experiment, updated)
        };
        res.json(results);
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /experiments/suggestions
 * Get suggested experiments based on user's data and past experiments
 * Query: userId
 */
exports.experimentsRouter.get("/suggestions", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const userId = req.query.userId;
        if (!userId) {
            return res.status(400).json({ error: "userId query parameter is required" });
        }
        const user = (0, db_1.getUserById)(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        const habits = (0, db_1.getDailyHabitLogsByUserIdAndDateRange)(userId, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10), new Date().toISOString().slice(0, 10));
        const stressLogs = (0, db_1.getStressLogsByUserIdAndDateRange)(userId, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10), new Date().toISOString().slice(0, 10));
        const pastExperiments = (0, db_1.getExperimentsByUserId)(userId);
        // Generate suggestions based on lowest-scoring areas
        const suggestions = [];
        // Simple suggestion logic: based on patterns
        const pattern = (0, compoundPatternService_1.detectCompoundPatterns)(habits, stressLogs);
        if (pattern && pattern.type === "negative_cycle") {
            suggestions.push({
                name: `Fix ${pattern.leveragePoint} first`,
                description: `A 7-day experiment targeting ${pattern.leveragePoint}`,
                focusHabit: pattern.leveragePoint,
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
    }
    catch (err) {
        next(err);
    }
});
// Helper: Generate outcome message
function generateOutcome(originalExperiment, completedExperiment) {
    const predicted = originalExperiment.predictedImpact?.stressDropPercent || 0;
    const actual = completedExperiment.actualImpact?.stressDropPercent || 0;
    if (actual > predicted * 1.2) {
        return `Predicted ${predicted}% but you achieved ${actual}%. You crushed it!`;
    }
    else if (actual >= predicted * 0.8) {
        return `Right on track. Predicted ${predicted}%, achieved ${actual}%. Strong work!`;
    }
    else if (actual >= 0) {
        return `Predicted ${predicted}%, achieved ${actual}%. Keep going—consistency compounds over time.`;
    }
    else {
        return `This experiment didn't work as expected. Let's try a different approach next time.`;
    }
}
//# sourceMappingURL=experimentsRoutes.js.map