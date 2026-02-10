"use strict";
/**
 * Notification Service
 * Handles reminders and notifications for experiments and habits
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateExperimentReminder = generateExperimentReminder;
exports.generateHabitReminder = generateHabitReminder;
exports.generateStreakMilestone = generateStreakMilestone;
exports.generatePatternNotification = generatePatternNotification;
exports.calculateNextReminderTime = calculateNextReminderTime;
exports.shouldSendReminder = shouldSendReminder;
exports.sendPushNotification = sendPushNotification;
exports.sendEmailNotification = sendEmailNotification;
/**
 * Generate experiment reminder message
 */
function generateExperimentReminder(experimentName, minutesUntil) {
    if (minutesUntil === 15) {
        return {
            title: `Experiment Reminder: ${experimentName}`,
            message: `Lights out in 15 minutes for your experiment. You've got this! 🔥`
        };
    }
    else if (minutesUntil === 5) {
        return {
            title: `Final Reminder: ${experimentName}`,
            message: `5 minutes until your experiment deadline. Almost there!`
        };
    }
    else {
        return {
            title: `Experiment Reminder: ${experimentName}`,
            message: `Don't forget: ${experimentName} - ${minutesUntil} minutes remaining.`
        };
    }
}
/**
 * Generate habit logging reminder
 */
function generateHabitReminder(streakDays) {
    if (streakDays === 0) {
        return {
            title: "Start Your Streak!",
            message: "Log your habits today to start building your streak! 🎯"
        };
    }
    else if (streakDays >= 7 && streakDays < 14) {
        return {
            title: `Keep Your ${streakDays}-Day Streak Going!`,
            message: `You're on a ${streakDays}-day streak! Log today to keep it alive. 🔥`
        };
    }
    else if (streakDays >= 30) {
        return {
            title: `Amazing ${streakDays}-Day Streak!`,
            message: `You're crushing it with ${streakDays} days! Don't break the streak now! 💪`
        };
    }
    else {
        return {
            title: "Daily Habit Check-in",
            message: `Time to log your habits! You're on a ${streakDays}-day streak.`
        };
    }
}
/**
 * Generate streak milestone notification
 */
function generateStreakMilestone(streakType, milestone) {
    const milestones = {
        7: "🔥 7-Day Streak! You're building momentum!",
        14: "🔥🔥 2-Week Streak! Consistency is key!",
        30: "🔥🔥🔥 30-Day Streak! You're unstoppable!",
        60: "🔥🔥🔥🔥 60-Day Streak! Incredible dedication!",
        90: "🔥🔥🔥🔥🔥 90-Day Streak! You're a habit master!",
        100: "💯 100-Day Streak! Legendary!",
        365: "🏆 1-Year Streak! You've transformed your life!"
    };
    return {
        title: milestones[milestone] || `${milestone}-Day Streak Achieved!`,
        message: `Congratulations! You've reached a ${milestone}-day ${streakType} streak. Keep going!`
    };
}
/**
 * Generate pattern detection notification
 */
function generatePatternNotification(patternDescription, leveragePoint) {
    return {
        title: "New Pattern Detected",
        message: `We noticed: ${patternDescription}. Your highest-impact move is to focus on ${leveragePoint}. Want to start an experiment?`
    };
}
/**
 * Calculate next reminder time
 */
function calculateNextReminderTime(reminderTime, timezone = "UTC") {
    const [hours, minutes] = reminderTime.split(":").map(Number);
    const now = new Date();
    const reminder = new Date();
    reminder.setHours(hours, minutes, 0, 0);
    // If reminder time has passed today, schedule for tomorrow
    if (reminder <= now) {
        reminder.setDate(reminder.getDate() + 1);
    }
    return reminder;
}
/**
 * Check if reminder should be sent
 */
function shouldSendReminder(scheduledFor, bufferMinutes = 0) {
    const scheduled = new Date(scheduledFor);
    const now = new Date();
    const diffMinutes = (scheduled.getTime() - now.getTime()) / (1000 * 60);
    return diffMinutes >= 0 && diffMinutes <= bufferMinutes;
}
/**
 * TODO: Integrate with push notification service
 * This would integrate with Firebase Cloud Messaging, OneSignal, or similar
 */
async function sendPushNotification(userId, title, message, data) {
    // Placeholder for push notification integration
    // In production, this would:
    // 1. Get user's device tokens from database
    // 2. Send notification via FCM/OneSignal/etc.
    // 3. Log notification status
    console.log(`[Notification] Would send to user ${userId}: ${title} - ${message}`);
    return true;
}
/**
 * TODO: Integrate with email service
 * This would integrate with nodemailer, SendGrid, or similar
 */
async function sendEmailNotification(email, subject, body) {
    // Placeholder for email integration
    // In production, this would:
    // 1. Use nodemailer or SendGrid
    // 2. Send formatted email
    // 3. Handle errors
    console.log(`[Email] Would send to ${email}: ${subject}`);
    return true;
}
//# sourceMappingURL=notificationService.js.map