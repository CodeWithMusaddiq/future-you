/**
 * Recommendations Service
 * Generates personalized experiment suggestions based on user patterns
 */
import type { DailyHabitLog, Experiment } from "../models/core";
export interface ExperimentSuggestion {
    name: string;
    description: string;
    focusHabit: "sleep" | "stress" | "exercise" | "nutrition" | "other";
    hypothesis: string;
    targetChange: string;
    estimatedDuration: number;
    predictedImpactScore: number;
    difficulty: "easy" | "medium" | "hard";
    reasoning: string;
}
/**
 * Generate experiment suggestions based on user's weakest area
 */
export declare function suggestExperimentByWeakestArea(habitLogs: DailyHabitLog[], pastExperiments: Experiment[]): ExperimentSuggestion | null;
/**
 * Suggest sleep improvement experiment
 */
export declare function suggestSleepExperiment(pastExperiments: Experiment[]): ExperimentSuggestion;
/**
 * Suggest exercise experiment
 */
export declare function suggestExerciseExperiment(pastExperiments: Experiment[]): ExperimentSuggestion;
/**
 * Suggest nutrition experiment
 */
export declare function suggestNutritionExperiment(pastExperiments: Experiment[]): ExperimentSuggestion;
/**
 * Suggest experiment based on detected patterns
 */
export declare function suggestPatternBreakingExperiment(patternDescription: string, pastExperiments: Experiment[]): ExperimentSuggestion | null;
/**
 * Get next recommended action for user
 */
export declare function getNextRecommendedAction(habitLogs: DailyHabitLog[], pastExperiments: Experiment[], patternDescription?: string): ExperimentSuggestion | null;
/**
 * Suggest next experiment after completing one
 * Progressively increase difficulty
 */
export declare function suggestFollowUpExperiment(completedExperiment: Experiment, habitLogs: DailyHabitLog[], pastExperiments: Experiment[]): ExperimentSuggestion | null;
//# sourceMappingURL=recommendationsService.d.ts.map