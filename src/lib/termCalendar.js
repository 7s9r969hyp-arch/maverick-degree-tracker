export function parseDate(value) {
  if (!value) return null;
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(value) {
  const d = parseDate(value);
  if (!d) return null;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatRange(start, end) {
  const s = parseDate(start);
  const e = parseDate(end);
  if (!s && !e) return null;
  if (s && !e) return formatDate(start);
  if (!s && e) return `Through ${formatDate(end)}`;
  if (s.getTime() === e.getTime()) return formatDate(start);
  const opts = { month: "short", day: "numeric" };
  const sameYear = s.getFullYear() === e.getFullYear();
  const startText = s.toLocaleDateString("en-US", sameYear ? opts : { ...opts, year: "numeric" });
  const endText = e.toLocaleDateString("en-US", { ...opts, year: "numeric" });
  return `${startText} – ${endText}`;
}

// The next term is the earliest one whose final deadline has not passed yet;
// if every term is over, the most recent one is shown.
export function pickNextTerm(terms) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dated = (terms || []).filter(
    (t) => parseDate(t.classes_start) || parseDate(t.withdraw_deadline)
  );

  const upcoming = dated
    .filter((t) => {
      const end = parseDate(t.withdraw_deadline) || parseDate(t.classes_start);
      return end && end >= today;
    })
    .sort((a, b) => (parseDate(a.classes_start) || 0) - (parseDate(b.classes_start) || 0));

  if (upcoming.length > 0) return upcoming[0];

  const past = [...dated].sort(
    (a, b) => (parseDate(b.classes_start) || 0) - (parseDate(a.classes_start) || 0)
  );
  return past[0] || null;
}