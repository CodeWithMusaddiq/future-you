/**
 * Notification Service
 * Handles reminders and notifications for experiments and habits
 */
export interface Notification {
    id: string;
    userId: string;
    type: "experiment_reminder" | "habit_reminder" | "streak_milestone" | "pattern_detected";
    title: string;
    message: string;
    scheduledFor: string;
    sent: boolean;
    sentAt?: string;
    metadata?: Record<string, unknown>;
}
export interface ReminderSchedule {
    experimentId: string;
    userId: string;
    reminderTime: string;
    timezone?: string;
    enabled: boolean;
}
/**
 * Generate experiment reminder message
 */
export declare function generateExperimentReminder(experimentName: string, minutesUntil: number): {
    title: string;
    message: string;
};
/**
 * Generate habit logging reminder
 */
export declare function generateHabitReminder(streakDays: number): {
    title: string;
    message: string;
};
/**
 * Generate streak milestone notification
 */
export declare function generateStreakMilestone(streakType: string, milestone: number): {
    title: string;
    message: string;
};
/**
 * Generate pattern detection notification
 */
export declare function generatePatternNotification(patternDescription: string, leveragePoint: string): {
    title: string;
    message: string;
};
/**
 * Calculate next reminder time
 */
export declare function calculateNextReminderTime(reminderTime: string, timezone?: string): Date;
/**
 * Check if reminder should be sent
 */
export declare function shouldSendReminder(scheduledFor: string, bufferMinutes?: number): boolean;
/**
 * TODO: Integrate with push notification service
 * This would integrate with Firebase Cloud Messaging, OneSignal, or similar
 */
export declare function sendPushNotification(userId: string, title: string, message: string, data?: Record<string, unknown>): Promise<boolean>;
/**
 * TODO: Integrate with email service
 * This would integrate with nodemailer, SendGrid, or similar
 */
export declare function sendEmailNotification(email: string, subject: string, body: string): Promise<boolean>;
//# sourceMappingURL=notificationService.d.ts.map