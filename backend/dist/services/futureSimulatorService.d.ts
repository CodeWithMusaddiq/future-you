import type { DailyHabitLog, StressLog, MedicalRecord, FutureScoreSnapshot } from "../models/core";
export type SimulatorInput = {
    userId: string;
    horizonYears: 1 | 5 | 10 | 20;
    habitsWindow: {
        habits: DailyHabitLog[];
        stress: StressLog[];
    };
    medicalRecords: MedicalRecord[];
};
export declare function simulateFuture(input: SimulatorInput): FutureScoreSnapshot;
//# sourceMappingURL=futureSimulatorService.d.ts.map