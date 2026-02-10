"use strict";
/**
 * Recommendations Service
 * Generates personalized experiment suggestions based on user patterns
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.suggestExperimentByWeakestArea = suggestExperimentByWeakestArea;
exports.suggestSleepExperiment = suggestSleepExperiment;
exports.suggestExerciseExperiment = suggestExerciseExperiment;
exports.suggestNutritionExperiment = suggestNutritionExperiment;
exports.suggestPatternBreakingExperiment = suggestPatternBreakingExperiment;
exports.getNextRecommendedAction = getNextRecommendedAction;
exports.suggestFollowUpExperiment = suggestFollowUpExperiment;
/**
 * Generate experiment suggestions based on user's weakest area
 */
function suggestExperimentByWeakestArea(habitLogs, pastExperiments) {
    if (habitLogs.length < 3)
        return null;
    // Calculate area scores (simplified version of health score components)
    const recentLogs = habitLogs.slice(-7);
    // Sleep score
    const sleepLogs = recentLogs.filter((log) => log.sleepHours);
    const avgSleep = sleepLogs.length > 0 ? sleepLogs.reduce((sum, log) => sum + (log.sleepHours || 0), 0) / sleepLogs.length : 0;
    const sleepScore = avgSleep >= 7 ? 80 : avgSleep >= 6 ? 60 : avgSleep >= 5 ? 40 : 20;
    // Exercise score
    const exerciseLogs = recentLogs.filter((log) => log.exerciseFrequency && log.exerciseFrequency !== "none");
    const exerciseScore = (exerciseLogs.length / 7) * 100;
    // Nutrition score
    const nutritionValue = { poor: 20, meh: 50, good: 75, great: 95 };
    const nutritionScores = recentLogs
        .map((log) => nutritionValue[log.mealQuality] || 50)
        .filter((s) => s);
    const nutritionScore = nutritionScores.reduce((a, b) => a + b, 0) / Math.max(1, nutritionScores.length);
    // Find weakest area
    const areas = [
        { name: "sleep", score: sleepScore, suggestion: suggestSleepExperiment(pastExperiments) },
        { name: "exercise", score: exerciseScore, suggestion: suggestExerciseExperiment(pastExperiments) },
        { name: "nutrition", score: nutritionScore, suggestion: suggestNutritionExperiment(pastExperiments) }
    ];
    areas.sort((a, b) => a.score - b.score);
    // Return suggestion from weakest area that hasn't been tried recently
    for (const area of areas) {
        if (area.suggestion)
            return area.suggestion;
    }
    return null;
}
/**
 * Suggest sleep improvement experiment
 */
function suggestSleepExperiment(pastExperiments) {
    const tried = pastExperiments.some((e) => e.focusHabit === "sleep" && e.status === "completed");
    return {
        name: tried ? "Advanced Sleep Optimization" : "7-Day Sleep Challenge",
        description: tried
            ? "Build a comprehensive sleep protocol combining early bedtime + no screens + cool room"
            : "Commit to sleeping by 11pm for 7 consecutive days",
        focusHabit: "sleep",
        hypothesis: tried
            ? "A complete sleep protocol can improve sleep quality and stress levels significantly"
            : "Moving bedtime earlier from current time to 11pm will improve sleep quality by 40%+",
        targetChange: tried ? "Sleep by 11pm + no screens after 10pm + keep bedroom below 65°F" : "In bed by 11pm every night",
        estimatedDuration: 7,
        predictedImpactScore: tried ? 45 : 30,
        difficulty: tried ? "hard" : "easy",
        reasoning: "Sleep is your foundation. Improving sleep by 1-2 hours cuts stress by 30% and improves decision-making. This experiment will prove it."
    };
}
/**
 * Suggest exercise experiment
 */
function suggestExerciseExperiment(pastExperiments) {
    const tried = pastExperiments.some((e) => e.focusHabit === "exercise" && e.status === "completed");
    return {
        name: tried ? "3x Per Week Consistent Exercise" : "20-Minute Walk Challenge",
        description: tried
            ? "Exercise 3+ times per week, building mild strength training + cardio routine"
            : "Take a 20-minute walk 3 days this week",
        focusHabit: "exercise",
        hypothesis: tried
            ? "Consistent exercise 3x/week will improve energy and reduce stress significantly"
            : "3 walks of 20 minutes will improve your energy and sleep quality",
        targetChange: tried ? "3+ exercise sessions per week (strength + cardio mix)" : "3x 20-minute walks this week",
        estimatedDuration: 7,
        predictedImpactScore: tried ? 35 : 20,
        difficulty: tried ? "medium" : "easy",
        reasoning: "You're not exercising enough. Even light activity (walking) improves sleep and immediately boosts mood."
    };
}
/**
 * Suggest nutrition experiment
 */
function suggestNutritionExperiment(pastExperiments) {
    const tried = pastExperiments.some((e) => e.focusHabit === "nutrition" && e.status === "completed");
    return {
        name: tried ? "Meal Prep for Success" : "No Junk Food For a Week",
        description: tried
            ? "Spend 2 hours Sunday prepping healthy meals for the week"
            : "Avoid one junk food item you usually eat daily",
        focusHabit: "nutrition",
        hypothesis: tried
            ? "Prepped meals eliminate decision fatigue and improve consistency 90%+"
            : "Removing one junk food item will improve energy and sleep quality",
        targetChange: tried ? "Prep 3 meals + 3 snacks every Sunday" : "Skip one regular junk food for 7 days",
        estimatedDuration: 7,
        predictedImpactScore: tried ? 30 : 15,
        difficulty: tried ? "hard" : "easy",
        reasoning: "When stressed, you eat poorly (we detected this pattern). Better nutrition → better sleep → less stress → better eating. Positive cycle."
    };
}
/**
 * Suggest experiment based on detected patterns
 */
function suggestPatternBreakingExperiment(patternDescription, pastExperiments) {
    const description = patternDescription.toLowerCase();
    // If sleep-stress pattern detected
    if (description.includes("sleep") && description.includes("stress")) {
        return {
            name: "Break the Sleep-Stress Cycle",
            description: "Improve sleep by 1-2 hours and track stress change",
            focusHabit: "sleep",
            hypothesis: "Fixing sleep first will automatically reduce stress",
            targetChange: "Sleep 7+ hours nightly for 10 days",
            estimatedDuration: 10,
            predictedImpactScore: 45,
            difficulty: "medium",
            reasoning: "We detected poor sleep → high stress correlation. Sleep is your highest-leverage point to break this cycle."
        };
    }
    // If stress-eating pattern detected
    if (description.includes("stress") && description.includes("eating")) {
        return {
            name: "Stress-Proof Your Meals",
            description: "Plan and prep meals on low-stress days for high-stress days",
            focusHabit: "nutrition",
            hypothesis: "Prepped meals prevent stress-eating poor choices",
            targetChange: "Prep 3 healthy snacks monthly for high-stress days",
            estimatedDuration: 14,
            predictedImpactScore: 25,
            difficulty: "easy",
            reasoning: "Your pattern: stressed → poor eating. Skip the stress response by pre-deciding meals when calm. Simple but effective."
        };
    }
    return null;
}
/**
 * Get next recommended action for user
 */
function getNextRecommendedAction(habitLogs, pastExperiments, patternDescription) {
    // If we detected a specific pattern, suggest breaking it
    if (patternDescription) {
        const patternSuggestion = suggestPatternBreakingExperiment(patternDescription, pastExperiments);
        if (patternSuggestion)
            return patternSuggestion;
    }
    // Otherwise suggest by weakest area
    return suggestExperimentByWeakestArea(habitLogs, pastExperiments);
}
/**
 * Suggest next experiment after completing one
 * Progressively increase difficulty
 */
function suggestFollowUpExperiment(completedExperiment, habitLogs, pastExperiments) {
    // If user successfully completed an experiment, suggest progressing
    if (completedExperiment.focusHabit === "sleep") {
        return suggestSleepExperiment(pastExperiments);
    }
    else if (completedExperiment.focusHabit === "exercise") {
        return suggestExerciseExperiment(pastExperiments);
    }
    else if (completedExperiment.focusHabit === "nutrition") {
        return suggestNutritionExperiment(pastExperiments);
    }
    return suggestExperimentByWeakestArea(habitLogs, pastExperiments);
}
//# sourceMappingURL=recommendationsService.js.map