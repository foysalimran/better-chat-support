// Business hours, same rules as the classic bubble (mSupport-main.js):
// `hours` maps day names to "HH:mm-HH:mm" in `timezone` (IANA name).
const WEEKDAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export function nowIn(timezone, date = new Date()) {
  if (timezone) {
    try {
      const parts = {};
      new Intl.DateTimeFormat("en-US", {
        timeZone: timezone, weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
      }).formatToParts(date).forEach((p) => (parts[p.type] = p.value));
      return { day: WEEKDAYS[parts.weekday], secs: (+parts.hour % 24) * 3600 + +parts.minute * 60 + +parts.second };
    } catch (e) {
      // Unknown timezone: fall back to local time.
    }
  }
  return { day: date.getDay(), secs: date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds() };
}

function toSecs(v) {
  const m = /^\s*(\d{1,2}):(\d{2})/.exec(v || "");
  return m ? +m[1] * 3600 + +m[2] * 60 : null;
}

/** True when `now` falls inside today's range. No hours configured = always open. */
export function isOpen(hours, timezone, date) {
  if (!hours || typeof hours !== "object" || !Object.keys(hours).length) return true;
  const now = nowIn(timezone, date);
  const range = String(hours[DAYS[now.day]] || "").split("-");
  const start = toSecs(range[0]);
  const end = toSecs(range[1]);
  if (start === null || end === null) return false;
  // 23:59 means "until midnight".
  const endSecs = end === 23 * 3600 + 59 * 60 ? 86400 : end;
  return now.secs >= start && now.secs < endSecs;
}
