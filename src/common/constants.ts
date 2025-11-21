/**
 * EMAIL_JOB_EXECUTION_TIME_IN_DAYS
 * --------------------------------
 * - Controls how often the email job runs.
 * - Allowed values: 1 to 7 (integer)
 *   1 => every day at 00:00:00 UTC
 *   2 => every 2nd day at 00:00:00 UTC (1,3,5,...)
 *   7 => roughly once a week at 00:00:00 UTC (1,8,15,...)
 */
export const EMAIL_JOB_EXECUTION_TIME_IN_DAYS = 1; // change 1–7 as needed

// Build cron string: sec min hour day-of-month month day-of-week
// Example result: "0 0 0 */3 * *"
export const EMAIL_JOB_CRON_EXPRESSION = `0 0 0 */${EMAIL_JOB_EXECUTION_TIME_IN_DAYS} * *`;
