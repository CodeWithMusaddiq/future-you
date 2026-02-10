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
    correlation: number;
    suggestedAction: string;
    lastDetected: string;
}
export interface CompoundEffect {
    cycle: string;
    multiplier: number;
    components: string[];
    breakingPoint: string;
    estimatedImpact: string;
}
/**
 * Find correlation between two variables
 * Returns value 0-1 (0 = no correlation, 1 = perfect correlation)
 */
export declare function calculateCorrelation(x: number[], y: number[]): number;
/**
 * Detect sleep-stress correlation
 * Poor sleep often leads to higher stress
 */
export declare function detectSleepStressPattern(habitLogs: DailyHabitLog[], stressLogs: StressLog[]): Pattern | null;
/**
 * Detect stress-eating pattern
 * High stress often leads to poor eating choices
 */
export declare function detectStressEatingPattern(habitLogs: DailyHabitLog[], stressLogs: StressLog[]): Pattern | null;
/**
 * Detect exercise-sleep quality pattern
 * Exercise improves sleep quality
 */
export declare function detectExerciseSleepPattern(habitLogs: DailyHabitLog[]): Pattern | null;
/**
 * Detect compound cycle (poor sleep → stress → poor eating → worse sleep)
 */
export declare function detectCompoundCycle(habitLogs: DailyHabitLog[], stressLogs: StressLog[]): CompoundEffect | null;
/**
 * Detect all patterns and return highest priority ones
 */
export declare function detectAllPatterns(habitLogs: DailyHabitLog[], stressLogs: StressLog[]): {
    patterns: Pattern[];
    compoundEffect: CompoundEffect | null;
};
//# sourceMappingURL=patternDetectionService.d.ts.map