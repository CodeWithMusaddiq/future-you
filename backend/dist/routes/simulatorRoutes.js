"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.simulatorRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const futureSimulatorService_1 = require("../services/futureSimulatorService");
const db_1 = require("../db");
const simulatorInputSchema = zod_1.z.object({
    userId: zod_1.z.string(),
    horizonYears: zod_1.z.union([zod_1.z.literal(1), zod_1.z.literal(5), zod_1.z.literal(10), zod_1.z.literal(20)]),
    habitsWindow: zod_1.z.object({
        habits: zod_1.z
            .array(zod_1.z.object({
            id: zod_1.z.string().optional(),
            userId: zod_1.z.string().optional(),
            date: zod_1.z.string(),
            sleepHours: zod_1.z.number().optional(),
            sleepQuality: zod_1.z.number().min(1).max(5).optional(),
            feltRested: zod_1.z.boolean().optional(),
            exerciseFrequency: zod_1.z.enum(["none", "light", "moderate", "intense"]).optional(),
            mealQuality: zod_1.z.enum(["poor", "meh", "good", "great"]).optional()
        }))
            .default([]),
        stress: zod_1.z
            .array(zod_1.z.object({
            id: zod_1.z.string().optional(),
            userId: zod_1.z.string().optional(),
            timestamp: zod_1.z.string(),
            level: zod_1.z.number().min(1).max(5),
            trigger: zod_1.z.enum(["work", "relationships", "health", "money", "other"]).optional()
        }))
            .default([])
    }),
    medicalRecords: zod_1.z
        .array(zod_1.z.object({
        id: zod_1.z.string().optional(),
        userId: zod_1.z.string().optional(),
        uploadedAt: zod_1.z.string().optional(),
        sourceFileName: zod_1.z.string(),
        sourceFilePath: zod_1.z.string().optional(),
        summary: zod_1.z.string().optional(),
        plainLanguageSummary: zod_1.z.string().optional(),
        structuredFindings: zod_1.z.record(zod_1.z.unknown()).optional(),
        citedSources: zod_1.z
            .array(zod_1.z.object({
            page: zod_1.z.number().optional(),
            snippet: zod_1.z.string().optional()
        }))
            .optional(),
        eventDate: zod_1.z.string().optional()
    }))
        .default([])
});
// Schema for quick predict with parameter overrides
const quickPredictSchema = zod_1.z.object({
    userId: zod_1.z.string(),
    horizonYears: zod_1.z.union([zod_1.z.literal("1"), zod_1.z.literal("5"), zod_1.z.literal("10"), zod_1.z.literal("20")]).default("5"),
    sleepHours: zod_1.z.number().optional(),
    sleepQuality: zod_1.z.number().min(1).max(5).optional(),
    exerciseFrequency: zod_1.z.enum(["none", "light", "moderate", "intense"]).optional(),
    mealQuality: zod_1.z.enum(["poor", "meh", "good", "great"]).optional(),
    stressLevel: zod_1.z.number().min(1).max(5).optional()
});
exports.simulatorRouter = (0, express_1.Router)();
/**
 * POST /simulator/simulate
 * Full simulation with explicit habits and stress logs
 */
exports.simulatorRouter.post("/simulate", (req, res, next) => {
    try {
        const parsed = simulatorInputSchema.parse(req.body);
        const snapshot = (0, futureSimulatorService_1.simulateFuture)({
            userId: parsed.userId,
            horizonYears: parsed.horizonYears,
            habitsWindow: {
                habits: (parsed.habitsWindow.habits || []).map((h) => ({
                    id: h.id || `h-${Date.now()}-${Math.random()}`,
                    userId: h.userId || parsed.userId,
                    date: h.date,
                    sleepHours: h.sleepHours,
                    sleepQuality: h.sleepQuality,
                    feltRested: h.feltRested,
                    exerciseFrequency: h.exerciseFrequency,
                    mealQuality: h.mealQuality
                })),
                stress: (parsed.habitsWindow.stress || []).map((s) => ({
                    id: s.id || `s-${Date.now()}-${Math.random()}`,
                    userId: s.userId || parsed.userId,
                    timestamp: s.timestamp,
                    level: s.level,
                    trigger: s.trigger
                }))
            },
            medicalRecords: (parsed.medicalRecords || []).map((m) => ({
                id: m.id || `m-${Date.now()}-${Math.random()}`,
                userId: m.userId || parsed.userId,
                uploadedAt: m.uploadedAt || new Date().toISOString(),
                sourceFileName: m.sourceFileName,
                sourceFilePath: m.sourceFilePath || "",
                summary: m.summary || "",
                plainLanguageSummary: m.plainLanguageSummary || "",
                structuredFindings: m.structuredFindings || {},
                citedSources: m.citedSources || [],
                eventDate: m.eventDate
            }))
        });
        (0, db_1.createFutureScoreSnapshot)(snapshot);
        res.json(snapshot);
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /simulator/predict
 * Quick prediction with parameter overrides (query params for real-time sliders)
 * Uses user's historical data as baseline, overrides with provided params
 */
exports.simulatorRouter.get("/predict", (req, res, next) => {
    try {
        const validation = quickPredictSchema.safeParse({
            userId: req.query.userId,
            horizonYears: req.query.horizonYears || "5",
            sleepHours: req.query.sleepHours ? parseFloat(req.query.sleepHours) : undefined,
            sleepQuality: req.query.sleepQuality ? parseInt(req.query.sleepQuality, 10) : undefined,
            exerciseFrequency: req.query.exerciseFrequency,
            mealQuality: req.query.mealQuality,
            stressLevel: req.query.stressLevel ? parseInt(req.query.stressLevel, 10) : undefined
        });
        if (!validation.success) {
            return res.status(400).json({ error: "Invalid query parameters", details: validation.error.flatten() });
        }
        const { userId, horizonYears, sleepHours, sleepQuality, exerciseFrequency, mealQuality, stressLevel } = validation.data;
        const user = (0, db_1.getUserById)(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        // Get last 30 days of historical data
        const today = new Date();
        const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
        const startDate = thirtyDaysAgo.toISOString().slice(0, 10);
        const endDate = today.toISOString().slice(0, 10);
        let habits = (0, db_1.getDailyHabitLogsByUserIdAndDateRange)(userId, startDate, endDate);
        let stress = (0, db_1.getStressLogsByUserIdAndDateRange)(userId, startDate, endDate);
        const medicalRecords = (0, db_1.getMedicalRecordsByUserId)(userId);
        // Override with provided parameters (for slider interaction)
        if (sleepHours !== undefined || sleepQuality !== undefined || exerciseFrequency !== undefined || mealQuality !== undefined) {
            // Create a synthetic day representing the scenario
            const syntheticDay = {
                id: `synthetic-${Date.now()}`,
                userId,
                date: today.toISOString().slice(0, 10),
                sleepHours: sleepHours ?? (habits[0]?.sleepHours ?? 6),
                sleepQuality: sleepQuality ?? (habits[0]?.sleepQuality ?? 3),
                exerciseFrequency: exerciseFrequency ?? (habits[0]?.exerciseFrequency ?? "light"),
                mealQuality: mealQuality ?? (habits[0]?.mealQuality ?? "meh")
            };
            habits = [...habits.slice(-29), syntheticDay];
        }
        if (stressLevel !== undefined) {
            const syntheticStress = stressLevel;
            const syntheticStressLog = {
                id: `synthetic-stress-${Date.now()}`,
                userId,
                timestamp: today.toISOString(),
                level: syntheticStress
            };
            stress = [...stress.slice(-29), syntheticStressLog];
        }
        const snapshot = (0, futureSimulatorService_1.simulateFuture)({
            userId,
            horizonYears: parseInt(horizonYears, 10),
            habitsWindow: { habits, stress },
            medicalRecords
        });
        (0, db_1.createFutureScoreSnapshot)(snapshot);
        res.json(snapshot);
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /simulator/compare
 * Compare two parameter sets (before vs after scenario)
 */
exports.simulatorRouter.get("/compare", (req, res, next) => {
    try {
        const userId = req.query.userId;
        const horizonYears = req.query.horizonYears || "5";
        if (!userId) {
            return res.status(400).json({ error: "userId is required" });
        }
        const user = (0, db_1.getUserById)(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        // Parse before scenario
        const beforeSleep = req.query.beforeSleep ? parseFloat(req.query.beforeSleep) : undefined;
        const beforeExercise = req.query.beforeExercise;
        const beforeMeal = req.query.beforeMeal;
        const beforeStress = req.query.beforeStress ? parseInt(req.query.beforeStress, 10) : undefined;
        // Parse after scenario
        const afterSleep = req.query.afterSleep ? parseFloat(req.query.afterSleep) : undefined;
        const afterExercise = req.query.afterExercise;
        const afterMeal = req.query.afterMeal;
        const afterStress = req.query.afterStress ? parseInt(req.query.afterStress, 10) : undefined;
        const today = new Date();
        const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
        const startDate = thirtyDaysAgo.toISOString().slice(0, 10);
        const endDate = today.toISOString().slice(0, 10);
        let baseHabits = (0, db_1.getDailyHabitLogsByUserIdAndDateRange)(userId, startDate, endDate);
        let baseStress = (0, db_1.getStressLogsByUserIdAndDateRange)(userId, startDate, endDate);
        const medicalRecords = (0, db_1.getMedicalRecordsByUserId)(userId);
        // Before scenario
        const beforeHabits = baseHabits.length
            ? [
                ...baseHabits.slice(-29),
                {
                    ...baseHabits[0],
                    sleepHours: beforeSleep ?? baseHabits[0].sleepHours,
                    exerciseFrequency: beforeExercise ?? baseHabits[0].exerciseFrequency,
                    mealQuality: beforeMeal ?? baseHabits[0].mealQuality
                }
            ]
            : [
                {
                    id: "default-habit",
                    userId,
                    date: today.toISOString().slice(0, 10),
                    sleepHours: beforeSleep ?? 6,
                    exerciseFrequency: beforeExercise ?? "light",
                    mealQuality: beforeMeal ?? "meh"
                }
            ];
        const beforeStressLogs = baseStress.length
            ? [...baseStress.slice(-29), { ...baseStress[0], level: (beforeStress ?? baseStress[0].level) }]
            : [{ id: "default-stress", userId, timestamp: today.toISOString(), level: (beforeStress ?? 3) }];
        const beforeSnapshot = (0, futureSimulatorService_1.simulateFuture)({
            userId,
            horizonYears: parseInt(horizonYears, 10),
            habitsWindow: { habits: beforeHabits, stress: beforeStressLogs },
            medicalRecords
        });
        // After scenario
        const afterHabits = baseHabits.length
            ? [
                ...baseHabits.slice(-29),
                {
                    ...baseHabits[0],
                    sleepHours: afterSleep ?? baseHabits[0].sleepHours,
                    exerciseFrequency: afterExercise ?? baseHabits[0].exerciseFrequency,
                    mealQuality: afterMeal ?? baseHabits[0].mealQuality
                }
            ]
            : [
                {
                    id: "default-habit-after",
                    userId,
                    date: today.toISOString().slice(0, 10),
                    sleepHours: afterSleep ?? 6,
                    exerciseFrequency: afterExercise ?? "light",
                    mealQuality: afterMeal ?? "meh"
                }
            ];
        const afterStressLogs = baseStress.length
            ? [...baseStress.slice(-29), { ...baseStress[0], level: (afterStress ?? baseStress[0].level) }]
            : [{ id: "default-stress-after", userId, timestamp: today.toISOString(), level: (afterStress ?? 3) }];
        const afterSnapshot = (0, futureSimulatorService_1.simulateFuture)({
            userId,
            horizonYears: parseInt(horizonYears, 10),
            habitsWindow: { habits: afterHabits, stress: afterStressLogs },
            medicalRecords
        });
        // Return comparison
        res.json({
            before: beforeSnapshot,
            after: afterSnapshot,
            deltas: {
                physicalHealth: afterSnapshot.physicalHealth - beforeSnapshot.physicalHealth,
                mentalResilience: afterSnapshot.mentalResilience - beforeSnapshot.mentalResilience,
                energyLevels: afterSnapshot.energyLevels - beforeSnapshot.energyLevels
            }
        });
    }
    catch (err) {
        next(err);
    }
});
//# sourceMappingURL=simulatorRoutes.js.map