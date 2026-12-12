const DAY_MS = 24 * 60 * 60 * 1000;

export function createTestDates(anchor = new Date()) {
  const anchorTime = anchor.getTime();
  if (!Number.isFinite(anchorTime)) throw new TypeError("Test date anchor must be a valid date.");

  function offsetByDays(days, hour = 12, minute = 0) {
    const date = new Date(anchorTime + days * DAY_MS);
    date.setUTCHours(hour, minute, 0, 0);
    return date;
  }

  return {
    now: new Date(anchorTime),
    future: (days = 30, hour = 19, minute = 0) => offsetByDays(days, hour, minute),
    past: (days = 30, hour = 18, minute = 0) => offsetByDays(-days, hour, minute),
  };
}

export function utcDateOnly(date) {
  return date.toISOString().slice(0, 10);
}
