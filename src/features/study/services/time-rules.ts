/**
 * The one definition of time studied (SPEC [17.5]).
 *
 * A session counts while a study screen is open and the tab is active. It ends
 * at the first of: 120 seconds idle, navigation away, or 3 hours. Whole
 * minutes are stored, per day and per course. Settings, Insights and the
 * Library list never count.
 */

export const IDLE_LIMIT_MS = 120_000;
export const SESSION_CAP_MINUTES = 180;
export const MINUTES_PER_SESSION_CAP = SESSION_CAP_MINUTES;
