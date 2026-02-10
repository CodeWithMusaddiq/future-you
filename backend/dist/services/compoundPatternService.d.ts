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
export declare function detectCompoundPatterns(habits: DailyHabitLog[], stressLogs: StressLog[]): CompoundPattern | null;
//# sourceMappingURL=compoundPatternService.d.ts.map