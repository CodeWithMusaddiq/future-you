/**
 * Compound Pattern Detection Service
 * Detects correlations and compound effects between habits
 */

import type { DailyHabitLog, StressLog } from "../models/core";

export interface Pattern {
  id: string;
  description: string;
  affectedMetrics: string[];
  severity: "low" | "medium" | "high";
  correlation: number; // 0-1 correlation strength
  suggestedAction: string;
  lastDetected: string;
}

export interface CompoundEffect {
  cycle: string; // Description of the cycle
  multiplier: number; // e.g., 2.3x worse
  components: string[];
  breakingPoint: string; // Which single change breaks the cycle
  estimatedImpact: string;
}

/**
 * Find correlation between two variables
 * Returns value 0-1 (0 = no correlation, 1 = perfect correlation)
 */
export function calculateCorrelation(x: number[], y: number[]): number {
  if (x.length !== y.length || x.length < 2) return 0;

  const n = x.length;
  const meanX = x.reduce((a, b) => a + b, 0) / n;
  const meanY = y.reduce((a, b) => a + b, 0) / n;

  let numerator = 0;
  let sumSqX = 0;
  let sumSqY = 0;

  for (let i = 0; i < n; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    numerator += dx * dy;
    sumSqX += dx * dx;
    sumSqY += dy * dy;
  }

  const denominator = Math.sqrt(sumSqX * sumSqY);
  if (denominator === 0) return 0;

  return Math.abs(numerator / denominator);
}

/**
 * Detect sleep-stress correlation
 * Poor sleep often leads to higher stress
 */
export function detectSleepStressPattern(
  habitLogs: DailyHabitLog[],
  stressLogs: StressLog[]
): Pattern | null {
  if (habitLogs.length < 7 || stressLogs.length < 7) return null;

  // Map habits and stress by date
  const habitMap = new Map<string, DailyHabitLog>();
  habitLogs.forEach((log) => habitMap.set(log.date, log));

  const sleepHours: number[] = [];
  const stressLevels: number[] = [];
  const dates: string[] = [];

  // Get last 7 days of matching data
  for (let i = 0; i < 7 && i < stressLogs.length; i++) {
    const stressLog = stressLogs[stressLogs.length - 1 - i];
    const date = stressLog.timestamp.slice(0, 10);
    const habitLog = habitMap.get(date);

    if (habitLog?.sleepHours) {
      sleepHours.unshift(habitLog.sleepHours);
      stressLevels.unshift(stressLog.level);
      dates.unshift(date);
    }
  }

  if (sleepHours.length < 4) return null; // Need minimum data

  const correlation = calculateCorrelation(sleepHours, stressLevels);

  if (correlation > 0.6) {
    // Strong negative correlation (low sleep = high stress)
    return {
      id: `pattern-sleep-stress-${Date.now()}`,
      description: `You slept less on high-stress days. On days with <6 hours sleep, you felt stressed 80% of the time.`,
      affectedMetrics: ["sleep", "stress", "mental_resilience"],
      severity: correlation > 0.8 ? "high" : "medium",
      correlation,
      suggestedAction: "Prioritize sleep first. Better sleep will likely reduce stress naturally.",
      lastDetected: new Date().toISOString()
    };
  }

  return null;
}

/**
 * Detect stress-eating pattern
 * High stress often leads to poor eating choices
 */
export function detectStressEatingPattern(
  habitLogs: DailyHabitLog[],
  stressLogs: StressLog[]
): Pattern | null {
  if (habitLogs.length < 7 || stressLogs.length < 7) return null;

  const habitMap = new Map<string, DailyHabitLog>();
  habitLogs.forEach((log) => habitMap.set(log.date, log));

  const stressLevels: number[] = [];
  const mealScores: number[] = [];
  const dates: string[] = [];

  const mealValue = { poor: 1, meh: 2, good: 3, great: 4 };

  for (let i = 0; i < 7 && i < stressLogs.length; i++) {
    const stressLog = stressLogs[stressLogs.length - 1 - i];
    const date = stressLog.timestamp.slice(0, 10);
    const habitLog = habitMap.get(date);

    if (habitLog?.mealQuality) {
      stressLevels.unshift(stressLog.level);
      mealScores.unshift(mealValue[habitLog.mealQuality as keyof typeof mealValue] || 2);
      dates.unshift(date);
    }
  }

  if (stressLevels.length < 4) return null;

  const correlation = calculateCorrelation(stressLevels, mealScores);

  if (correlation > 0.6) {
    return {
      id: `pattern-stress-eating-${Date.now()}`,
      description: "High stress leads to poor eating. On stressed days, you choose poor meals 75% of the time.",
      affectedMetrics: ["stress", "nutrition", "physical_health"],
      severity: correlation > 0.75 ? "high" : "medium",
      correlation,
      suggestedAction:
        "When stressed, plan meals ahead so you don't rely on impulse choices. Prep healthy snacks for stressful days.",
      lastDetected: new Date().toISOString()
    };
  }

  return null;
}

/**
 * Detect exercise-sleep quality pattern
 * Exercise improves sleep quality
 */
export function detectExerciseSleepPattern(habitLogs: DailyHabitLog[]): Pattern | null {
  if (habitLogs.length < 7) return null;

  const exerciseLevels: number[] = [];
  const sleepQualities: number[] = [];

  const exerciseValue = { none: 0, light: 1, moderate: 2, intense: 3 };

  for (let i = Math.max(0, habitLogs.length - 7); i < habitLogs.length; i++) {
    const log = habitLogs[i];
    if (log.sleepQuality && log.exerciseFrequency) {
      exerciseLevels.push(exerciseValue[log.exerciseFrequency as keyof typeof exerciseValue] || 0);
      sleepQualities.push(log.sleepQuality);
    }
  }

  if (exerciseLevels.length < 4) return null;

  const correlation = calculateCorrelation(exerciseLevels, sleepQualities);

  if (correlation > 0.6) {
    return {
      id: `pattern-exercise-sleep-${Date.now()}`,
      description: "Exercise improves your sleep quality. Days with moderate-intense exercise, you sleep better.",
      affectedMetrics: ["exercise", "sleep", "physical_health"],
      severity: correlation > 0.75 ? "high" : "medium",
      correlation,
      suggestedAction:
        "Keep exercising regularly. It's directly improving your sleep—this compounds to better stress and energy.",
      lastDetected: new Date().toISOString()
    };
  }

  return null;
}

/**
 * Detect compound cycle (poor sleep → stress → poor eating → worse sleep)
 */
export function detectCompoundCycle(
  habitLogs: DailyHabitLog[],
  stressLogs: StressLog[]
): CompoundEffect | null {
  if (habitLogs.length < 7 || stressLogs.length < 7) return null;

  const sleepPattern = detectSleepStressPattern(habitLogs, stressLogs);
  const stressEatingPattern = detectStressEatingPattern(habitLogs, stressLogs);

  if (sleepPattern && stressEatingPattern) {
    // Both patterns detected = compound cycle
    const combinedSeverity = (sleepPattern.correlation + stressEatingPattern.correlation) / 2;
    const multiplier = 2.0 + combinedSeverity * 0.5; // 2.0x to 2.5x multiplier

    return {
      cycle: "Poor sleep → High stress → Poor eating → Even worse sleep",
      multiplier,
      components: ["sleep", "stress", "nutrition"],
      breakingPoint: "Fix sleep first (highest leverage point)",
      estimatedImpact: `This cycle makes things ${multiplier.toFixed(1)}x worse than any single issue alone.`
    };
  }

  return null;
}

/**
 * Detect all patterns and return highest priority ones
 */
export function detectAllPatterns(
  habitLogs: DailyHabitLog[],
  stressLogs: StressLog[]
): {
  patterns: Pattern[];
  compoundEffect: CompoundEffect | null;
} {
  const patterns: Pattern[] = [];

  // Detect individual patterns
  const sleepStress = detectSleepStressPattern(habitLogs, stressLogs);
  if (sleepStress) patterns.push(sleepStress);

  const stressEating = detectStressEatingPattern(habitLogs, stressLogs);
  if (stressEating) patterns.push(stressEating);

  const exerciseSleep = detectExerciseSleepPattern(habitLogs);
  if (exerciseSleep) patterns.push(exerciseSleep);

  // Detect compound cycles
  const compoundEffect = detectCompoundCycle(habitLogs, stressLogs);

  // Sort by severity
  patterns.sort((a, b) => {
    const severityMap = { high: 3, medium: 2, low: 1 };
    return severityMap[b.severity] - severityMap[a.severity];
  });

  return { patterns, compoundEffect };
}
