import type { DailyHabitLog, StressLog, FutureScoreSnapshot, MedicalRecord } from "../models/core";

type HabitWindow = {
  habits: DailyHabitLog[];
  stress: StressLog[];
};

export function computeBaseFutureScore(
  userId: string,
  horizonYears: number,
  window: HabitWindow,
  medicalRecords: MedicalRecord[]
): FutureScoreSnapshot {
  const now = new Date().toISOString();

  const physicalHealth = clamp(
    60 +
      sleepContribution(window.habits) +
      exerciseContribution(window.habits) +
      nutritionContribution(window.habits) +
      medicalPenalty(medicalRecords),
    0,
    100
  );

  const mentalResilience = clamp(
    55 + sleepMentalContribution(window.habits) + stressContribution(window.stress),
    0,
    100
  );

  const energyLevels = clamp(
    55 + sleepEnergyContribution(window.habits) + nutritionEnergyContribution(window.habits),
    0,
    100
  );

  const riskLevel: FutureScoreSnapshot["riskLevel"] =
    physicalHealth >= 70 && mentalResilience >= 65 ? "low" : physicalHealth >= 55 ? "moderate" : "high";

  const explanation = buildPlainExplanation({
    horizonYears,
    physicalHealth,
    mentalResilience,
    energyLevels,
    riskLevel
  });

  return {
    id: `${userId}-${horizonYears}-${now}`,
    userId,
    createdAt: now,
    horizonYears,
    physicalHealth,
    mentalResilience,
    energyLevels,
    riskLevel,
    explanation
  };
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function average<T>(items: T[], selector: (item: T) => number | undefined): number | undefined {
  if (!items.length) return undefined;
  const values = items.map(selector).filter((v): v is number => typeof v === "number");
  if (!values.length) return undefined;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function sleepContribution(habits: DailyHabitLog[]): number {
  const avgSleep = average(habits, (h) => h.sleepHours) ?? 6;
  if (avgSleep < 5) return -15;
  if (avgSleep < 6) return -8;
  if (avgSleep < 7) return 0;
  if (avgSleep < 8) return 5;
  return 3;
}

function sleepMentalContribution(habits: DailyHabitLog[]): number {
  const avgSleep = average(habits, (h) => h.sleepHours) ?? 6;
  if (avgSleep < 5) return -20;
  if (avgSleep < 6) return -12;
  if (avgSleep < 7) return -5;
  if (avgSleep < 8) return 4;
  return 6;
}

function sleepEnergyContribution(habits: DailyHabitLog[]): number {
  const avgSleep = average(habits, (h) => h.sleepHours) ?? 6;
  if (avgSleep < 5) return -18;
  if (avgSleep < 6) return -10;
  if (avgSleep < 7) return -4;
  if (avgSleep < 8) return 5;
  return 4;
}

function exerciseContribution(habits: DailyHabitLog[]): number {
  const scoreMap: Record<NonNullable<DailyHabitLog["exerciseFrequency"]>, number> = {
    none: -8,
    light: 0,
    moderate: 6,
    intense: 8
  };
  const avg = average(
    habits,
    (h) => (h.exerciseFrequency ? scoreMap[h.exerciseFrequency] : undefined)
  );
  if (avg === undefined) return 0;
  return avg;
}

function nutritionContribution(habits: DailyHabitLog[]): number {
  const scoreMap: Record<NonNullable<DailyHabitLog["mealQuality"]>, number> = {
    poor: -10,
    meh: -3,
    good: 4,
    great: 8
  };
  const avg = average(
    habits,
    (h) => (h.mealQuality ? scoreMap[h.mealQuality] : undefined)
  );
  if (avg === undefined) return 0;
  return avg;
}

function nutritionEnergyContribution(habits: DailyHabitLog[]): number {
  const scoreMap: Record<NonNullable<DailyHabitLog["mealQuality"]>, number> = {
    poor: -12,
    meh: -4,
    good: 3,
    great: 7
  };
  const avg = average(
    habits,
    (h) => (h.mealQuality ? scoreMap[h.mealQuality] : undefined)
  );
  if (avg === undefined) return 0;
  return avg;
}

function stressContribution(stress: StressLog[]): number {
  const avg = average(stress, (s) => s.level);
  if (avg === undefined) return 0;
  if (avg >= 4.5) return -18;
  if (avg >= 4) return -14;
  if (avg >= 3.5) return -10;
  if (avg >= 3) return -6;
  if (avg >= 2) return -3;
  return 3;
}

function medicalPenalty(medicalRecords: MedicalRecord[]): number {
  // Very simple: if we detect key conditions in structuredFindings, apply small penalties
  let penalty = 0;
  for (const record of medicalRecords) {
    const tags = (record.structuredFindings?.["tags"] as string[]) || [];
    if (tags.includes("pre-diabetic")) penalty -= 6;
    if (tags.includes("hypertension")) penalty -= 5;
    if (tags.includes("vitamin-d-deficiency")) penalty -= 3;
  }
  return penalty;
}

function buildPlainExplanation(input: {
  horizonYears: number;
  physicalHealth: number;
  mentalResilience: number;
  energyLevels: number;
  riskLevel: FutureScoreSnapshot["riskLevel"];
}): string {
  const parts: string[] = [];

  parts.push(
    `Over the next ${input.horizonYears} years, your current patterns project to a physical health score around ${Math.round(
      input.physicalHealth
    )}/100, mental resilience around ${Math.round(
      input.mentalResilience
    )}/100, and energy levels near ${Math.round(input.energyLevels)}/100.`
  );

  if (input.riskLevel === "low") {
    parts.push("Overall risk is low, but small improvements in sleep, stress, and movement can still add up.");
  } else if (input.riskLevel === "moderate") {
    parts.push(
      "Overall risk is moderate. Improving sleep consistency and reducing stress spikes would likely have the biggest impact."
    );
  } else {
    parts.push(
      "Overall risk is high. Focusing on one core habit—usually sleep or stress—can start to reverse the trend."
    );
  }

  parts.push(
    "These scores are estimates based on your logged sleep, stress, movement, eating patterns, and any known medical context. They are meant for awareness and planning, not diagnosis."
  );

  return parts.join(" ");
}

