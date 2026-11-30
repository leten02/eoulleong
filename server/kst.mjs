// Korean time for server jobs. Every scheduled job reasons in KST, whatever the server clock says.
const KST_OFFSET = 9 * 3600e3;

/** A Date whose UTC fields read as Korean wall-clock time. */
export const kstClock = (now = Date.now()) => new Date(now + KST_OFFSET);
/** "YYYY-MM-DD" in Korean time. */
export const kstDay = (now = Date.now()) => kstClock(now).toISOString().slice(0, 10);
