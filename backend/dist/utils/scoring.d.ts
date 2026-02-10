import type { DailyHabitLog, StressLog, FutureScoreSnapshot, MedicalRecord } from "../models/core";
type HabitWindow = {
    habits: DailyHabitLog[];
    stress: StressLog[];
};
export declare function computeBaseFutureScore(userId: string, horizonYears: number, window: HabitWindow, medicalRecords: MedicalRecord[]): FutureScoreSnapshot;
export declare function clamp(value: number, min: number, max: number): number;
export {};
//# sourceMappingURL=scoring.d.ts.map