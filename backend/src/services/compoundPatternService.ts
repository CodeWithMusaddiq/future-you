import type { DailyHabitLog, StressLog } from "../models/core";

export type CompoundPattern = {
  type: "negative_cycle" | "positive_cycle";
  description: string;
  riskMultiplier: number;
  leveragePoint: "sleep" | "stress" | "nutrition" | "exercise";
  evidence: {
    shortSleepHighStressDays: number;
    junkFoodOnStressDays: number;
  };
};

export function detectCompoundPatterns(
  habits: DailyHabitLog[],
  stressLogs: StressLog[]
): CompoundPattern | null {
  if (!habits.length || !stressLogs.length) return null;

  const byDate = new Map<string, { habit?: DailyHabitLog; stressLevels: number[] }>();

  for (const h of habits) {
    byDate.set(h.date, { ...(byDate.get(h.date) || {}), habit: h, stressLevels: [] });
  }

  for (const s of stressLogs) {
    const date = s.timestamp.slice(0, 10);
    const entry = byDate.get(date) || { stressLevels: [] };
    entry.stressLevels.push(s.level);
    byDate.set(date, entry);
  }

  let shortSleepHighStressDays = 0;
  let junkFoodOnStressDays = 0;
  let totalDaysWithBoth = 0;

  for (const [, entry] of byDate) {
    if (!entry.habit || !entry.stressLevels.length) continue;
    const avgStress = entry.stressLevels.reduce((a, b) => a + b, 0) / entry.stressLevels.length;

    const shortSleep = (entry.habit.sleepHours ?? 7) < 6;
    const highStress = avgStress >= 4;
    const junkFood = entry.habit.mealQuality === "poor" || entry.habit.mealQuality === "meh";

    if (shortSleep && highStress) {
      shortSleepHighStressDays += 1;
    }
    if (highStress && junkFood) {
      junkFoodOnStressDays += 1;
    }
    if (shortSleep || highStress) {
      totalDaysWithBoth += 1;
    }
  }

  if (totalDaysWithBoth < 5) return null;

  const shortSleepHighStressRate = shortSleepHighStressDays / totalDaysWithBoth;
  const junkFoodOnStressRate = junkFoodOnStressDays / totalDaysWithBoth;

  if (shortSleepHighStressRate > 0.6 && junkFoodOnStressRate > 0.6) {
    const riskMultiplier = 2 + (shortSleepHighStressRate + junkFoodOnStressRate) / 2;

    return {
      type: "negative_cycle",
      description:
        "Poor sleep, high stress, and lower-quality eating are feeding into each other and making things worse than any single habit alone.",
      riskMultiplier: Number(riskMultiplier.toFixed(1)),
      leveragePoint: "sleep",
      evidence: {
        shortSleepHighStressDays,
        junkFoodOnStressDays
      }
    };
  }

  return null;
}

