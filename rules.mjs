// The decisions, kept apart from the network so they can be tested.

const ddmmyyyy = (d) =>
  `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;

// First stop inside the destination country, where you clear immigration and may recheck bags.
// Returns null when the flight goes straight to the destination.
export function entryStop(leg, entryCountry) {
  const s = leg.segments;
  for (let i = 0; i < s.length - 1; i++) {
    if (s[i].toCountry === entryCountry) {
      return { minutes: (new Date(s[i + 1].departureTime) - new Date(s[i].arrivalTime)) / 60000, city: s[i].toCity };
    }
  }
  return null;
}

export const isTooShort = (stop, minMinutes) => stop !== null && stop.minutes < minMinutes;

// Departure dates split into 15-day windows, starting tomorrow.
export function windows(today, monthsAhead) {
  const out = [];
  const end = new Date(today.getFullYear(), today.getMonth() + monthsAhead, today.getDate());
  let from = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  while (from <= end) {
    const to = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 14);
    out.push([ddmmyyyy(from), ddmmyyyy(to < end ? to : end)]);
    from = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 15);
  }
  return out;
}

// Show a match when it is new, cheaper than last time, or was last shown long ago.
export function shouldShow(match, before, now, repeatAfterDays) {
  return !before || match.price < before.price || now - before.at >= repeatAfterDays * 86400000;
}
