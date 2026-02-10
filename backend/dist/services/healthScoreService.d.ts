/**
 * Health Score Calculation Service
 * Calculates Future Score and component metrics based on habits + medical context
 */
import type { DailyHabitLog, StressLog, MedicalRecord, FutureScoreSnapshot } from "../models/core";
export interface HealthMetrics {
    physicalHealth: number;
    mentalResilience: number;
    energyLevels: number;
    riskLevel: "low" | "moderate" | "high";
    futureScore: number;
}
export interface ScoreFactors {
    sleepScore: number;
    stressScore: number;
    exerciseScore: number;
    nutritionScore: number;
    medicalContext: number;
}
/**
 * Calculate sleep score (0-100) based on hours and quality
 */
export declare function calculateSleepScore(sleepHours?: number, sleepQuality?: number): number;
/**
 * Calculate stress score (0-100) based on recent stress logs
 * Higher number = lower stress (better)
 */
export declare function calculateStressScore(stressLogs: StressLog[]): number;
/**
 * Calculate exercise score (0-100) based on frequency
 */
export declare function calculateExerciseScore(logs: DailyHabitLog[]): number;
/**
 * Calculate nutrition score (0-100) based on meal quality
 */
export declare function calculateNutritionScore(logs: DailyHabitLog[]): number;
/**
 * Calculate medical context multiplier
 * If user has pre-existing conditions, adjust risk and baseline scores
 */
export declare function calculateMedicalContextFactor(medicalRecords: MedicalRecord[]): number;
/**
 * Calculate risk level based on scores
 */
export declare function calculateRiskLevel(physicalHealth: number, mentalResilience: number, energyLevels: number): "low" | "moderate" | "high";
/**
 * Main function: Calculate complete health metrics
 */
export declare function calculateHealthMetrics(dailyLogs: DailyHabitLog[], stressLogs: StressLog[], medicalRecords: MedicalRecord[]): HealthMetrics;
/**
 * Create a snapshot of current health metrics with explanation
 */
export declare function createHealthSnapshot(userId: string, metrics: HealthMetrics, horizonYears?: number): FutureScoreSnapshot;
//# sourceMappingURL=healthScoreService.d.ts.map