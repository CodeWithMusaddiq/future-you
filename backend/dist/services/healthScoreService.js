"use strict";
/**
 * Health Score Calculation Service
 * Calculates Future Score and component metrics based on habits + medical context
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateSleepScore = calculateSleepScore;
exports.calculateStressScore = calculateStressScore;
exports.calculateExerciseScore = calculateExerciseScore;
exports.calculateNutritionScore = calculateNutritionScore;
exports.calculateMedicalContextFactor = calculateMedicalContextFactor;
exports.calculateRiskLevel = calculateRiskLevel;
exports.calculateHealthMetrics = calculateHealthMetrics;
exports.createHealthSnapshot = createHealthSnapshot;
/**
 * Calculate sleep score (0-100) based on hours and quality
 */
function calculateSleepScore(sleepHours, sleepQuality) {
    if (!sleepHours)
        return 30; // Low baseline if no data
    // Optimal sleep is 7-8 hours
    let score = 0;
    const difference = Math.abs(sleepHours - 7.5);
    if (difference <= 0.5) {
        score = 100; // Perfect 7-8 hours
    }
    else if (difference <= 1) {
        score = 85; // Close to optimal
    }
    else if (difference <= 2) {
        score = 70; // Acceptable range
    }
    else if (difference <= 3) {
        score = 50; // Poor range
    }
    else {
        score = 30; // Very poor
    }
    // Adjust by quality rating (1-5)
    if (sleepQuality) {
        const qualityBonus = (sleepQuality - 1) * 5; // 0-20 point bonus
        score = Math.min(100, score + qualityBonus);
    }
    return Math.round(score);
}
/**
 * Calculate stress score (0-100) based on recent stress logs
 * Higher number = lower stress (better)
 */
function calculateStressScore(stressLogs) {
    if (stressLogs.length === 0)
        return 50; // Neutral if no data
    const recentLogs = stressLogs.slice(-7); // Last 7 days
    const avgStressLevel = recentLogs.reduce((sum, log) => sum + log.level, 0) / recentLogs.length;
    // Map stress level (1-5) to score (100-0)
    // Level 1 = 100, Level 5 = 0
    return Math.round(((6 - avgStressLevel) / 5) * 100);
}
/**
 * Calculate exercise score (0-100) based on frequency
 */
function calculateExerciseScore(logs) {
    if (logs.length === 0)
        return 20; // Very low baseline
    const recentLogs = logs.slice(-7);
    const exerciseCount = recentLogs.filter((log) => log.exerciseFrequency && log.exerciseFrequency !== "none").length;
    const frequency = exerciseCount / 7; // Exercise days per week
    if (frequency >= 4)
        return 90; // 4+ days/week = excellent
    if (frequency >= 3)
        return 75; // 3 days/week = good
    if (frequency >= 2)
        return 60; // 2 days/week = fair
    if (frequency >= 1)
        return 40; // 1 day/week = poor
    return 20; // No exercise = very poor
}
/**
 * Calculate nutrition score (0-100) based on meal quality
 */
function calculateNutritionScore(logs) {
    if (logs.length === 0)
        return 40;
    const recentLogs = logs.slice(-7);
    const mealQualities = recentLogs.map((log) => {
        switch (log.mealQuality) {
            case "great":
                return 90;
            case "good":
                return 70;
            case "meh":
                return 40;
            case "poor":
                return 10;
            default:
                return 50;
        }
    });
    return Math.round(mealQualities.reduce((a, b) => a + b, 0) / mealQualities.length);
}
/**
 * Calculate medical context multiplier
 * If user has pre-existing conditions, adjust risk and baseline scores
 */
function calculateMedicalContextFactor(medicalRecords) {
    if (medicalRecords.length === 0)
        return 1.0; // No adjustment
    const riskKeywords = [
        "diabetic",
        "hypertension",
        "pre-diabetic",
        "prediabetic",
        "high blood pressure",
        "cholesterol",
        "heart disease",
        "cardiovascular"
    ];
    let multiplier = 1.0;
    let riskCount = 0;
    for (const record of medicalRecords) {
        const text = (record.summary + (record.plainLanguageSummary || "")).toLowerCase();
        for (const keyword of riskKeywords) {
            if (text.includes(keyword)) {
                riskCount++;
            }
        }
    }
    // Each detected risk factor reduces multiplier
    multiplier = Math.max(0.6, 1.0 - riskCount * 0.15);
    return multiplier;
}
/**
 * Calculate risk level based on scores
 */
function calculateRiskLevel(physicalHealth, mentalResilience, energyLevels) {
    const avg = (physicalHealth + mentalResilience + energyLevels) / 3;
    if (avg >= 70)
        return "low";
    if (avg >= 50)
        return "moderate";
    return "high";
}
/**
 * Main function: Calculate complete health metrics
 */
function calculateHealthMetrics(dailyLogs, stressLogs, medicalRecords) {
    // Calculate individual scores
    const recentLog = dailyLogs.length > 0 ? dailyLogs[dailyLogs.length - 1] : null;
    const sleepScore = calculateSleepScore(recentLog?.sleepHours, recentLog?.sleepQuality);
    const stressScore = calculateStressScore(stressLogs);
    const exerciseScore = calculateExerciseScore(dailyLogs);
    const nutritionScore = calculateNutritionScore(dailyLogs);
    const medicalMultiplier = calculateMedicalContextFactor(medicalRecords);
    // Component scores
    const physicalHealth = Math.round((sleepScore * 0.25 + exerciseScore * 0.35 + nutritionScore * 0.4) * medicalMultiplier);
    const mentalResilience = Math.round(stressScore * medicalMultiplier);
    const energyLevels = Math.round((sleepScore * 0.4 + exerciseScore * 0.35 + stressScore * 0.25) * medicalMultiplier);
    // Overall Future Score
    const futureScore = Math.round((physicalHealth + mentalResilience + energyLevels) / 3);
    // Risk level
    const riskLevel = calculateRiskLevel(physicalHealth, mentalResilience, energyLevels);
    return {
        physicalHealth,
        mentalResilience,
        energyLevels,
        riskLevel,
        futureScore
    };
}
/**
 * Create a snapshot of current health metrics with explanation
 */
function createHealthSnapshot(userId, metrics, horizonYears = 5) {
    const explanations = {
        1: "Your health trajectory for the next year based on current habits.",
        5: "Where your health will likely be in 5 years if you maintain current patterns.",
        10: "Projected health status in 10 years based on compound effects of today's choices.",
        20: "Long-term outlook: how your habits today shape your health in 20 years."
    };
    return {
        id: `snapshot-${userId}-${Date.now()}`,
        userId,
        createdAt: new Date().toISOString(),
        horizonYears,
        physicalHealth: metrics.physicalHealth,
        mentalResilience: metrics.mentalResilience,
        energyLevels: metrics.energyLevels,
        riskLevel: metrics.riskLevel,
        explanation: explanations[horizonYears] || "Your health projection."
    };
}
//# sourceMappingURL=healthScoreService.js.map