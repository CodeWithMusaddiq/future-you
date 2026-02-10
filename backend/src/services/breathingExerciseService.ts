/**
 * Breathing Exercise Service
 * Provides guided breathing exercises for stress reduction
 */

export interface BreathingExercise {
  id: string;
  name: string;
  duration: number; // seconds
  cycles: number; // number of breath cycles
  inhaleDuration: number; // seconds
  exhaleDuration: number; // seconds
  holdDuration?: number; // optional hold between breaths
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
export function getBreathingExercises(): BreathingExercise[] {
  return [
    {
      id: "box-breathing",
      name: "Box Breathing (4-4-4-4)",
      duration: 120, // 2 minutes
      cycles: 5,
      inhaleDuration: 4,
      exhaleDuration: 4,
      holdDuration: 4,
      description: "Inhale for 4 seconds, hold for 4 seconds, exhale for 4 seconds, hold for 4 seconds. Repeat 5 times.",
      benefits: "Reduces cortisol by ~15%, improves focus, calms nervous system"
    },
    {
      id: "deep-breathing",
      name: "Deep Breathing (4-7-8)",
      duration: 60, // 1 minute
      cycles: 5,
      inhaleDuration: 4,
      exhaleDuration: 8,
      holdDuration: 7,
      description: "Inhale for 4 seconds, hold for 7 seconds, exhale for 8 seconds. Repeat 5 times.",
      benefits: "Promotes relaxation, reduces anxiety, helps with sleep"
    },
    {
      id: "quick-relief",
      name: "Quick Relief (3-3-3)",
      duration: 30, // 30 seconds
      cycles: 5,
      inhaleDuration: 3,
      exhaleDuration: 3,
      description: "Simple 3-second inhale, 3-second exhale. Repeat 5 times.",
      benefits: "Quick stress relief, can be done anywhere, immediate calming effect"
    },
    {
      id: "equal-breathing",
      name: "Equal Breathing (5-5)",
      duration: 60, // 1 minute
      cycles: 6,
      inhaleDuration: 5,
      exhaleDuration: 5,
      description: "Inhale for 5 seconds, exhale for 5 seconds. Repeat 6 times.",
      benefits: "Balances nervous system, improves focus, reduces stress"
    }
  ];
}

/**
 * Get a specific breathing exercise by ID
 */
export function getBreathingExerciseById(id: string): BreathingExercise | null {
  const exercises = getBreathingExercises();
  return exercises.find((ex) => ex.id === id) || null;
}

/**
 * Get recommended breathing exercise based on stress level
 */
export function getRecommendedBreathingExercise(stressLevel: number): BreathingExercise {
  const exercises = getBreathingExercises();

  if (stressLevel >= 4) {
    // High stress - use deep breathing
    return exercises.find((ex) => ex.id === "deep-breathing") || exercises[0];
  } else if (stressLevel >= 3) {
    // Moderate stress - use box breathing
    return exercises.find((ex) => ex.id === "box-breathing") || exercises[0];
  } else {
    // Low stress - use quick relief
    return exercises.find((ex) => ex.id === "quick-relief") || exercises[0];
  }
}

/**
 * Generate breathing exercise instructions with timing
 */
export function generateBreathingInstructions(exercise: BreathingExercise): {
  phases: Array<{ phase: "inhale" | "hold" | "exhale" | "pause"; duration: number; instruction: string }>;
  totalDuration: number;
} {
  const phases: Array<{ phase: "inhale" | "hold" | "exhale" | "pause"; duration: number; instruction: string }> = [];

  for (let cycle = 1; cycle <= exercise.cycles; cycle++) {
    phases.push({
      phase: "inhale",
      duration: exercise.inhaleDuration,
      instruction: `Cycle ${cycle}/${exercise.cycles}: Breathe in slowly...`
    });

    if (exercise.holdDuration) {
      phases.push({
        phase: "hold",
        duration: exercise.holdDuration,
        instruction: `Hold your breath...`
      });
    }

    phases.push({
      phase: "exhale",
      duration: exercise.exhaleDuration,
      instruction: `Breathe out slowly...`
    });

    if (exercise.holdDuration && cycle < exercise.cycles) {
      phases.push({
        phase: "pause",
        duration: exercise.holdDuration,
        instruction: `Pause...`
      });
    }
  }

  return {
    phases,
    totalDuration: phases.reduce((sum, phase) => sum + phase.duration, 0)
  };
}
