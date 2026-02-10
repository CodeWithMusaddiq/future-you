"use strict";
/**
 * Streak Tracking Service
 * Calculates and tracks user streaks for habits and experiments
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateHabitLoggingStreak = calculateHabitLoggingStreak;
exports.calculateExperimentStreak = calculateExperimentStreak;
exports.calculateStressCheckinStreak = calculateStressCheckinStreak;
exports.getAllStreaks = getAllStreaks;
/**
 * Calculate habit logging streak
 */
function calculateHabitLoggingStreak(habitLogs) {
    if (habitLogs.length === 0) {
        return {
            type: "habit-logging",
            currentStreak: 0,
            longestStreak: 0,
            lastActivityDate: null,
            isActive: false,
            nextMilestone: 7,
            milestoneMessage: "Log for 7 days to start your streak!"
        };
    }
    // Sort logs by date (most recent first)
    const sortedLogs = [...habitLogs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    // Calculate current streak
    let currentStreak = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let expectedDate = new Date(today);
    let foundToday = false;
    for (const log of sortedLogs) {
        const logDate = new Date(log.date);
        logDate.setHours(0, 0, 0, 0);
        if (!foundToday) {
            // Check if we have today's log
            if (logDate.getTime() === expectedDate.getTime()) {
                foundToday = true;
                currentStreak = 1;
                expectedDate = new Date(expectedDate);
                expectedDate.setDate(expectedDate.getDate() - 1);
            }
            else if (logDate.getTime() < expectedDate.getTime()) {
                // We're missing today, check if we have yesterday
                expectedDate = new Date(today);
                expectedDate.setDate(expectedDate.getDate() - 1);
                if (logDate.getTime() === expectedDate.getTime()) {
                    foundToday = false;
                    currentStreak = 1;
                    expectedDate.setDate(expectedDate.getDate() - 1);
                }
                else {
                    break; // Streak broken
                }
            }
        }
        else {
            // Continue checking consecutive days
            if (logDate.getTime() === expectedDate.getTime()) {
                currentStreak++;
                expectedDate.setDate(expectedDate.getDate() - 1);
            }
            else {
                break; // Streak broken
            }
        }
    }
    // Calculate longest streak
    let longestStreak = 0;
    let tempStreak = 0;
    let lastDate = null;
    for (const log of sortedLogs) {
        const logDate = new Date(log.date);
        logDate.setHours(0, 0, 0, 0);
        if (lastDate === null) {
            tempStreak = 1;
            lastDate = logDate;
        }
        else {
            const daysDiff = Math.floor((lastDate.getTime() - logDate.getTime()) / (1000 * 60 * 60 * 24));
            if (daysDiff === 1) {
                tempStreak++;
            }
            else {
                longestStreak = Math.max(longestStreak, tempStreak);
                tempStreak = 1;
            }
            lastDate = logDate;
        }
    }
    longestStreak = Math.max(longestStreak, tempStreak);
    // Determine next milestone
    const milestones = [7, 14, 30, 60, 90, 100, 180, 365];
    const nextMilestone = milestones.find((m) => m > currentStreak) || null;
    const milestoneMessage = nextMilestone
        ? `Keep going! ${nextMilestone - currentStreak} more days until ${nextMilestone} days! 🔥`
        : null;
    return {
        type: "habit-logging",
        currentStreak,
        longestStreak,
        lastActivityDate: sortedLogs[0]?.date || null,
        isActive: currentStreak > 0,
        nextMilestone,
        milestoneMessage
    };
}
/**
 * Calculate experiment completion streak
 */
function calculateExperimentStreak(experiments) {
    const completedExperiments = experiments.filter((exp) => exp.status === "completed");
    if (completedExperiments.length === 0) {
        return {
            type: "experiment",
            currentStreak: 0,
            longestStreak: 0,
            lastActivityDate: null,
            isActive: false,
            nextMilestone: 1,
            milestoneMessage: "Complete your first experiment to start a streak!"
        };
    }
    // Sort by completion date
    const sorted = [...completedExperiments].sort((a, b) => {
        const dateA = a.endDate ? new Date(a.endDate).getTime() : 0;
        const dateB = b.endDate ? new Date(b.endDate).getTime() : 0;
        return dateB - dateA;
    });
    // Calculate streaks (experiments completed within 30 days of each other)
    let currentStreak = 1;
    let longestStreak = 1;
    let tempStreak = 1;
    for (let i = 1; i < sorted.length; i++) {
        const prevEndDate = sorted[i - 1].endDate;
        const currEndDate = sorted[i].endDate;
        const prevDate = prevEndDate ? new Date(prevEndDate) : null;
        const currDate = currEndDate ? new Date(currEndDate) : null;
        if (prevDate && currDate) {
            const daysDiff = Math.floor((prevDate.getTime() - currDate.getTime()) / (1000 * 60 * 60 * 24));
            if (daysDiff <= 30) {
                tempStreak++;
                if (i === 1)
                    currentStreak = tempStreak;
            }
            else {
                longestStreak = Math.max(longestStreak, tempStreak);
                tempStreak = 1;
            }
        }
    }
    longestStreak = Math.max(longestStreak, tempStreak);
    const milestones = [3, 5, 10, 15, 20];
    const nextMilestone = milestones.find((m) => m > currentStreak) || null;
    const milestoneMessage = nextMilestone
        ? `Complete ${nextMilestone - currentStreak} more experiments to reach ${nextMilestone}!`
        : null;
    return {
        type: "experiment",
        currentStreak,
        longestStreak,
        lastActivityDate: sorted[0]?.endDate || null,
        isActive: currentStreak > 0,
        nextMilestone,
        milestoneMessage
    };
}
/**
 * Calculate stress check-in streak
 */
function calculateStressCheckinStreak(stressLogs) {
    if (stressLogs.length === 0) {
        return {
            type: "stress-checkin",
            currentStreak: 0,
            longestStreak: 0,
            lastActivityDate: null,
            isActive: false,
            nextMilestone: 7,
            milestoneMessage: "Check in for 7 days to start your streak!"
        };
    }
    // Group by date
    const logsByDate = new Map();
    stressLogs.forEach((log) => {
        const date = log.timestamp.slice(0, 10);
        logsByDate.set(date, (logsByDate.get(date) || 0) + 1);
    });
    const sortedDates = Array.from(logsByDate.keys()).sort((a, b) => b.localeCompare(a));
    // Calculate current streak
    let currentStreak = 0;
    const today = new Date().toISOString().slice(0, 10);
    let expectedDate = today;
    for (const date of sortedDates) {
        if (date === expectedDate || (currentStreak === 0 && date === getYesterday(today))) {
            currentStreak++;
            expectedDate = getPreviousDay(date);
        }
        else {
            break;
        }
    }
    // Calculate longest streak
    let longestStreak = 0;
    let tempStreak = 0;
    let lastDate = null;
    for (const date of sortedDates) {
        if (lastDate === null) {
            tempStreak = 1;
            lastDate = date;
        }
        else {
            const daysDiff = getDaysDifference(lastDate, date);
            if (daysDiff === 1) {
                tempStreak++;
            }
            else {
                longestStreak = Math.max(longestStreak, tempStreak);
                tempStreak = 1;
            }
            lastDate = date;
        }
    }
    longestStreak = Math.max(longestStreak, tempStreak);
    const milestones = [7, 14, 30, 60, 90];
    const nextMilestone = milestones.find((m) => m > currentStreak) || null;
    const milestoneMessage = nextMilestone
        ? `Keep checking in! ${nextMilestone - currentStreak} more days until ${nextMilestone} days! 🔥`
        : null;
    return {
        type: "stress-checkin",
        currentStreak,
        longestStreak,
        lastActivityDate: sortedDates[0] || null,
        isActive: currentStreak > 0,
        nextMilestone,
        milestoneMessage
    };
}
/**
 * Get all streaks for a user
 */
function getAllStreaks(habitLogs, experiments, stressLogs) {
    const habitStreak = calculateHabitLoggingStreak(habitLogs);
    const experimentStreak = calculateExperimentStreak(experiments);
    const stressStreak = calculateStressCheckinStreak(stressLogs);
    const allStreaks = [habitStreak, experimentStreak, stressStreak];
    const activeStreaks = allStreaks.filter((s) => s.isActive);
    const longestStreak = Math.max(...allStreaks.map((s) => s.longestStreak));
    let message = "";
    if (activeStreaks.length === 3) {
        message = "🔥 Amazing! You're maintaining all three streaks!";
    }
    else if (activeStreaks.length === 2) {
        message = "Great job! Keep up the momentum!";
    }
    else if (activeStreaks.length === 1) {
        message = "Good start! Try to build more streaks.";
    }
    else {
        message = "Start logging to build your first streak!";
    }
    return {
        habitLogging: habitStreak,
        experiments: experimentStreak,
        stressCheckin: stressStreak,
        overall: {
            totalActiveStreaks: activeStreaks.length,
            longestStreak,
            message
        }
    };
}
// Helper functions
function getPreviousDay(date) {
    const d = new Date(date);
    d.setDate(d.getDate() - 1);
    return d.toISOString().slice(0, 10);
}
function getYesterday(today) {
    return getPreviousDay(today);
}
function getDaysDifference(date1, date2) {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    return Math.floor((d1.getTime() - d2.getTime()) / (1000 * 60 * 60 * 24));
}
//# sourceMappingURL=streakService.js.map