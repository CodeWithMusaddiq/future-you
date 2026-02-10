import type { DailyHabitLog, StressLog, MedicalRecord, FutureScoreSnapshot } from "../models/core";
import { computeBaseFutureScore } from "../utils/scoring";

export type SimulatorInput = {
  userId: string;
  horizonYears: 1 | 5 | 10 | 20;
  habitsWindow: {
    habits: DailyHabitLog[];
    stress: StressLog[];
  };
  medicalRecords: MedicalRecord[];
};

export function simulateFuture(input: SimulatorInput): FutureScoreSnapshot {
  return computeBaseFutureScore(
    input.userId,
    input.horizonYears,
    {
      habits: input.habitsWindow.habits,
      stress: input.habitsWindow.stress
    },
    input.medicalRecords
  );
}

