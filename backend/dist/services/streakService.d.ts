/**
 * Streak Tracking Service
 * Calculates and tracks user streaks for habits and experiments
 */
import type { DailyHabitLog, Experiment } from "../models/core";
export interface StreakInfo {
    type: "habit-logging" | "experiment" | "stress-checkin";
    currentStreak: number;
    longestStreak: number;
    lastActivityDate: string | null;
    isActive: boolean;
    nextMilestone: number | null;
    milestoneMessage: string | null;
}
/**
 * Calculate habit logging streak
 */
export declare function calculateHabitLoggingStreak(habitLogs: DailyHabitLog[]): StreakInfo;
/**
 * Calculate experiment completion streak
 */
export declare function calculateExperimentStreak(experiments: Experiment[]): StreakInfo;
/**
 * Calculate stress check-in streak
 */
export declare function calculateStressCheckinStreak(stressLogs: Array<{
    timestamp: string;
}>): StreakInfo;
/**
 * Get all streaks for a user
 */
export declare function getAllStreaks(habitLogs: DailyHabitLog[], experiments: Experiment[], stressLogs: Array<{
    timestamp: string;
}>): {
    habitLogging: StreakInfo;
    experiments: StreakInfo;
    stressCheckin: StreakInfo;
    overall: {
        totalActiveStreaks: number;
        longestStreak: number;
        message: string;
    };
};
//# sourceMappingURL=streakService.d.ts.map