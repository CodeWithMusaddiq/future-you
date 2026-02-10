/**
 * Breathing Exercise Service
 * Provides guided breathing exercises for stress reduction
 */
export interface BreathingExercise {
    id: string;
    name: string;
    duration: number;
    cycles: number;
    inhaleDuration: number;
    exhaleDuration: number;
    holdDuration?: number;
    description: string;
    benefits: string;
}
export interface BreathingSession {
    exerciseId: string;
    userId: string;
    startedAt: string;
    completedAt?: string;
    completed: boolean;
    duration: number;
}
/**
 * Get available breathing exercises
 */
export declare function getBreathingExercises(): BreathingExercise[];
/**
 * Get a specific breathing exercise by ID
 */
export declare function getBreathingExerciseById(id: string): BreathingExercise | null;
/**
 * Get recommended breathing exercise based on stress level
 */
export declare function getRecommendedBreathingExercise(stressLevel: number): BreathingExercise;
/**
 * Generate breathing exercise instructions with timing
 */
export declare function generateBreathingInstructions(exercise: BreathingExercise): {
    phases: Array<{
        phase: "inhale" | "hold" | "exhale" | "pause";
        duration: number;
        instruction: string;
    }>;
    totalDuration: number;
};
//# sourceMappingURL=breathingExerciseService.d.ts.map