import { Router } from "express";
import { z } from "zod";

import { simulateFuture } from "../services/futureSimulatorService";
import {
  getDailyHabitLogsByUserIdAndDateRange,
  getStressLogsByUserIdAndDateRange,
  getMedicalRecordsByUserId,
  createFutureScoreSnapshot,
  getUserById
} from "../db";
import type { DailyHabitLog, StressLog } from "../models/core";

const simulatorInputSchema = z.object({
  userId: z.string(),
  horizonYears: z.union([z.literal(1), z.literal(5), z.literal(10), z.literal(20)]),
  habitsWindow: z.object({
    habits: z
      .array(
        z.object({
          id: z.string().optional(),
          userId: z.string().optional(),
          date: z.string(),
          sleepHours: z.number().optional(),
          sleepQuality: z.number().min(1).max(5).optional(),
          feltRested: z.boolean().optional(),
          exerciseFrequency: z.enum(["none", "light", "moderate", "intense"]).optional(),
          mealQuality: z.enum(["poor", "meh", "good", "great"]).optional()
        })
      )
      .default([]),
    stress: z
      .array(
        z.object({
          id: z.string().optional(),
          userId: z.string().optional(),
          timestamp: z.string(),
          level: z.number().min(1).max(5),
          trigger: z.enum(["work", "relationships", "health", "money", "other"]).optional()
        })
      )
      .default([])
  }),
  medicalRecords: z
    .array(
      z.object({
        id: z.string().optional(),
        userId: z.string().optional(),
        uploadedAt: z.string().optional(),
        sourceFileName: z.string(),
        sourceFilePath: z.string().optional(),
        summary: z.string().optional(),
        plainLanguageSummary: z.string().optional(),
        structuredFindings: z.record(z.unknown()).optional(),
        citedSources: z
          .array(
            z.object({
              page: z.number().optional(),
              snippet: z.string().optional()
            })
          )
          .optional(),
        eventDate: z.string().optional()
      })
    )
    .default([])
});

// Schema for quick predict with parameter overrides
const quickPredictSchema = z.object({
  userId: z.string(),
  horizonYears: z.union([z.literal("1"), z.literal("5"), z.literal("10"), z.literal("20")]).default("5"),
  sleepHours: z.number().optional(),
  sleepQuality: z.number().min(1).max(5).optional(),
  exerciseFrequency: z.enum(["none", "light", "moderate", "intense"]).optional(),
  mealQuality: z.enum(["poor", "meh", "good", "great"]).optional(),
  stressLevel: z.number().min(1).max(5).optional()
});

export const simulatorRouter = Router();

/**
 * POST /simulator/simulate
 * Full simulation with explicit habits and stress logs
 */
simulatorRouter.post("/simulate", (req, res, next) => {
  try {
    const parsed = simulatorInputSchema.parse(req.body);
    const snapshot = simulateFuture({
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
          level: s.level as 1 | 2 | 3 | 4 | 5,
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
    createFutureScoreSnapshot(snapshot);
    res.json(snapshot);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /simulator/predict
 * Quick prediction with parameter overrides (query params for real-time sliders)
 * Uses user's historical data as baseline, overrides with provided params
 */
simulatorRouter.get("/predict", (req, res, next) => {
  try {
    const validation = quickPredictSchema.safeParse({
      userId: req.query.userId,
      horizonYears: req.query.horizonYears || "5",
      sleepHours: req.query.sleepHours ? parseFloat(req.query.sleepHours as string) : undefined,
      sleepQuality: req.query.sleepQuality ? parseInt(req.query.sleepQuality as string, 10) : undefined,
      exerciseFrequency: req.query.exerciseFrequency,
      mealQuality: req.query.mealQuality,
      stressLevel: req.query.stressLevel ? parseInt(req.query.stressLevel as string, 10) : undefined
    });

    if (!validation.success) {
      return res.status(400).json({ error: "Invalid query parameters", details: validation.error.flatten() });
    }

    const { userId, horizonYears, sleepHours, sleepQuality, exerciseFrequency, mealQuality, stressLevel } =
      validation.data;

    const user = getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Get last 30 days of historical data
    const today = new Date();
    const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    const startDate = thirtyDaysAgo.toISOString().slice(0, 10);
    const endDate = today.toISOString().slice(0, 10);

    let habits = getDailyHabitLogsByUserIdAndDateRange(userId, startDate, endDate);
    let stress = getStressLogsByUserIdAndDateRange(userId, startDate, endDate);
    const medicalRecords = getMedicalRecordsByUserId(userId);

    // Override with provided parameters (for slider interaction)
    if (sleepHours !== undefined || sleepQuality !== undefined || exerciseFrequency !== undefined || mealQuality !== undefined) {
      // Create a synthetic day representing the scenario
      const syntheticDay: DailyHabitLog = {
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
        level: syntheticStress as 1 | 2 | 3 | 4 | 5
      };
      stress = [...stress.slice(-29), syntheticStressLog];
    }

    const snapshot = simulateFuture({
      userId,
      horizonYears: parseInt(horizonYears as unknown as string, 10) as 1 | 5 | 10 | 20,
      habitsWindow: { habits, stress },
      medicalRecords
    });

    createFutureScoreSnapshot(snapshot);
    res.json(snapshot);
  } catch (err) {
    next(err);
  }
});

/**
 * GET /simulator/compare
 * Compare two parameter sets (before vs after scenario)
 */
simulatorRouter.get("/compare", (req, res, next) => {
  try {
    const userId = req.query.userId as string;
    const horizonYears = (req.query.horizonYears as string) || "5";

    if (!userId) {
      return res.status(400).json({ error: "userId is required" });
    }

    const user = getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Parse before scenario
    const beforeSleep = req.query.beforeSleep ? parseFloat(req.query.beforeSleep as string) : undefined;
    const beforeExercise = req.query.beforeExercise as string | undefined;
    const beforeMeal = req.query.beforeMeal as string | undefined;
    const beforeStress = req.query.beforeStress ? parseInt(req.query.beforeStress as string, 10) : undefined;

    // Parse after scenario
    const afterSleep = req.query.afterSleep ? parseFloat(req.query.afterSleep as string) : undefined;
    const afterExercise = req.query.afterExercise as string | undefined;
    const afterMeal = req.query.afterMeal as string | undefined;
    const afterStress = req.query.afterStress ? parseInt(req.query.afterStress as string, 10) : undefined;

    const today = new Date();
    const thirtyDaysAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    const startDate = thirtyDaysAgo.toISOString().slice(0, 10);
    const endDate = today.toISOString().slice(0, 10);

    let baseHabits = getDailyHabitLogsByUserIdAndDateRange(userId, startDate, endDate);
    let baseStress = getStressLogsByUserIdAndDateRange(userId, startDate, endDate);
    const medicalRecords = getMedicalRecordsByUserId(userId);

    // Before scenario
    const beforeHabits: DailyHabitLog[] = baseHabits.length
      ? [
          ...baseHabits.slice(-29),
          {
            ...baseHabits[0],
            sleepHours: beforeSleep ?? baseHabits[0].sleepHours,
            exerciseFrequency: (beforeExercise as any) ?? baseHabits[0].exerciseFrequency,
            mealQuality: (beforeMeal as any) ?? baseHabits[0].mealQuality
          }
        ]
      : [
          {
            id: "default-habit",
            userId,
            date: today.toISOString().slice(0, 10),
            sleepHours: beforeSleep ?? 6,
            exerciseFrequency: (beforeExercise as any) ?? "light",
            mealQuality: (beforeMeal as any) ?? "meh"
          }
        ];

    const beforeStressLogs = baseStress.length
      ? [...baseStress.slice(-29), { ...baseStress[0], level: (beforeStress ?? baseStress[0].level) as any }]
      : [{ id: "default-stress", userId, timestamp: today.toISOString(), level: (beforeStress ?? 3) as any }];

    const beforeSnapshot = simulateFuture({
      userId,
      horizonYears: parseInt(horizonYears as unknown as string, 10) as 1 | 5 | 10 | 20,
      habitsWindow: { habits: beforeHabits, stress: beforeStressLogs },
      medicalRecords
    });

    // After scenario
    const afterHabits: DailyHabitLog[] = baseHabits.length
      ? [
          ...baseHabits.slice(-29),
          {
            ...baseHabits[0],
            sleepHours: afterSleep ?? baseHabits[0].sleepHours,
            exerciseFrequency: (afterExercise as any) ?? baseHabits[0].exerciseFrequency,
            mealQuality: (afterMeal as any) ?? baseHabits[0].mealQuality
          }
        ]
      : [
          {
            id: "default-habit-after",
            userId,
            date: today.toISOString().slice(0, 10),
            sleepHours: afterSleep ?? 6,
            exerciseFrequency: (afterExercise as any) ?? "light",
            mealQuality: (afterMeal as any) ?? "meh"
          }
        ];

    const afterStressLogs = baseStress.length
      ? [...baseStress.slice(-29), { ...baseStress[0], level: (afterStress ?? baseStress[0].level) as any }]
      : [{ id: "default-stress-after", userId, timestamp: today.toISOString(), level: (afterStress ?? 3) as any }];

    const afterSnapshot = simulateFuture({
      userId,
      horizonYears: parseInt(horizonYears as unknown as string, 10) as 1 | 5 | 10 | 20,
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
  } catch (err) {
    next(err);
  }
});

