const weekdayIndex = {
  Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3,
  Thursday: 4, Friday: 5, Saturday: 6
};

function zonedParts(value, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date(value));
  const result = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return {
    weekday: weekdayIndex[result.weekday],
    date: `${result.year}-${result.month}-${result.day}`,
    minute: Number(result.hour) * 60 + Number(result.minute)
  };
}

export function findMatchingProviderSchedule(startsAt, endsAt, schedules = []) {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) return null;

  for (const schedule of schedules) {
    try {
      const localStart = zonedParts(start, schedule.timezone);
      const localEnd = zonedParts(end, schedule.timezone);
      if (
        localStart.date === localEnd.date &&
        localStart.weekday === schedule.weekday &&
        localStart.minute >= schedule.startMinute &&
        localEnd.minute <= schedule.endMinute
      ) return schedule;
    } catch {
      // Invalid IANA timezone configuration cannot authorize a booking.
    }
  }
  return null;
}
