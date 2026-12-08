import { normalizeCode, getCourseNumber, getDiscipline, parseRangeCode } from "@/lib/degreeUtils";

const SEASONS = ["Spring", "Summer", "Fall"];

export function parseTermLabel(label) {
  const match = String(label || "").match(/^(Spring|Summer|Fall)\s+(\d{4})$/i);
  if (!match) return null;
  const season = match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
  const year = parseInt(match[2], 10);
  return { season, year, index: year * 3 + SEASONS.indexOf(season) };
}

export function termLabel(index) {
  return `${SEASONS[index % 3]} ${Math.floor(index / 3)}`;
}

export function currentTermIndex(date = new Date()) {
  const month = date.getMonth();
  const year = date.getFullYear();
  if (month <= 4) return year * 3;
  if (month <= 6) return year * 3 + 1;
  return year * 3 + 2;
}

// The current term is already underway, so planning always begins with the next one.
export function upcomingTermIndex(date = new Date()) {
  return currentTermIndex(date) + 1;
}

export function graduationTermOptions(count = 18) {
  const start = upcomingTermIndex();
  return Array.from({ length: count }, (_, i) => termLabel(start + i));
}

// Builds a term-by-term plan for the courses still needed. Prerequisites are not
// stored in this app's data, so ordering uses the catalog's own sequence: courses
// that satisfy "Prerequisites to the Major" first, then by course level.
export function buildRoadmap({ analysis, plannedCourses = [], settings }) {
  const graduation = parseTermLabel(settings?.graduation_term);
  const capacity = Math.max(3, Math.min(24, Number(settings?.max_credits_per_term) || 15));
  const includeSummer = Boolean(settings?.include_summer);
  const pacing = settings?.pacing === "frontload" ? "frontload" : "even";

  if (!graduation) {
    return { plan: [], leftover: [], warnings: [], totalCredits: 0, capacity, needsSetup: true };
  }

  const startIndex = upcomingTermIndex();
  const termIndexes = [];
  for (let i = startIndex; i <= graduation.index; i += 1) {
    if (!includeSummer && SEASONS[i % 3] === "Summer") continue;
    termIndexes.push(i);
  }

  if (termIndexes.length === 0) {
    return {
      plan: [],
      leftover: [],
      warnings: [
        {
          type: "past",
          text: `${settings.graduation_term} is the current term or earlier, so there are no future terms to plan. Pick a later graduation term.`,
        },
      ],
      totalCredits: 0,
      capacity,
      needsSetup: false,
    };
  }

  const plannedSet = new Set(plannedCourses.map((c) => normalizeCode(c.course_code)));
  const used = new Set();
  const items = [];
  const warnings = [];

  (analysis?.remainingRequired || []).forEach((req) => {
    const code = normalizeCode(req.course_code);
    if (!code || used.has(code) || plannedSet.has(code)) return;
    used.add(code);
    items.push({
      course_code: req.course_code,
      course_name: req.course_name || "",
      credits: req.credits || 3,
      reason: req.category || "Required",
      priority: /prerequisit/i.test(req.category || "") ? 0 : 1,
      level: getCourseNumber(req.course_code) ?? 999,
    });
  });

  (analysis?.unsatisfiedGroups || []).forEach((group) => {
    const stillNeeded = Math.max(
      0,
      (group.minCredits || 0) - (group.completedCredits || 0) - (group.inProgressCredits || 0)
    );
    if (stillNeeded <= 0) return;

    const disciplinesNeeded = Math.max(
      0,
      (group.minDisciplines || 0) - (group.completedDisciplines?.length || 0) - (group.inProgressDisciplines?.length || 0)
    );

    const knownDisciplines = new Set([
      ...(group.completedDisciplines || []),
      ...(group.inProgressDisciplines || []),
    ]);

    const candidates = (group.options || [])
      .filter((option) => option.course_code && !parseRangeCode(option.course_code))
      .map((option) => ({
        option,
        code: normalizeCode(option.course_code),
        department: getDiscipline(option.course_code),
      }))
      .filter((entry) => entry.code && !used.has(entry.code) && !plannedSet.has(entry.code))
      .map((entry) => ({ ...entry, isNewDiscipline: !knownDisciplines.has(entry.department) }));

    candidates.sort((a, b) => {
      if (a.isNewDiscipline !== b.isNewDiscipline) return a.isNewDiscipline ? -1 : 1;
      return (getCourseNumber(a.option.course_code) ?? 999) - (getCourseNumber(b.option.course_code) ?? 999);
    });

    let scheduled = 0;
    const chosenDepartments = new Set();
    for (const candidate of candidates) {
      const creditsDone = scheduled >= stillNeeded;
      const disciplinesDone = disciplinesNeeded === 0 || chosenDepartments.size >= disciplinesNeeded;
      if (creditsDone && disciplinesDone) break;
      used.add(candidate.code);
      chosenDepartments.add(candidate.department);
      scheduled += candidate.option.credits || 3;
      items.push({
        course_code: candidate.option.course_code,
        course_name: candidate.option.course_name || "",
        credits: candidate.option.credits || 3,
        reason: group.label,
        priority: 2,
        level: getCourseNumber(candidate.option.course_code) ?? 999,
      });
    }

    if (scheduled < stillNeeded) {
      warnings.push({
        type: "group",
        text: `"${group.label}" lists only ${scheduled} of the ${stillNeeded} credits still needed — confirm options with your advisor.`,
      });
    }
  });

  items.sort(
    (a, b) =>
      a.priority - b.priority ||
      a.level - b.level ||
      String(a.course_code).localeCompare(String(b.course_code))
  );

  const totalCredits = items.reduce((sum, item) => sum + item.credits, 0);
  const perTermLimit =
    pacing === "frontload"
      ? capacity
      : Math.max(6, Math.min(capacity, Math.ceil(totalCredits / termIndexes.length)));

  const plan = termIndexes.map((index) => ({ term: termLabel(index), courses: [], credits: 0 }));
  const leftover = [];

  items.forEach((item) => {
    const target = plan.find((term) => term.credits + item.credits <= perTermLimit);
    if (target) {
      target.courses.push(item);
      target.credits += item.credits;
    } else {
      leftover.push(item);
    }
  });

  if (leftover.length > 0) {
    const leftoverCredits = leftover.reduce((sum, item) => sum + item.credits, 0);
    warnings.push({
      type: "overflow",
      text: `${leftover.length} course${leftover.length === 1 ? "" : "s"} (${leftoverCredits} credits) don't fit before ${settings.graduation_term}. Add a term, raise the credit load, or include summer.`,
    });
  }

  if (plannedCourses.length > 0) {
    warnings.push({
      type: "planned",
      text: `${plannedCourses.length} planned course${plannedCourses.length === 1 ? "" : "s"} are treated as already scheduled and left out of this roadmap.`,
    });
  }

  return {
    plan: plan.filter((term) => term.courses.length > 0),
    leftover,
    warnings,
    totalCredits,
    perTermLimit,
    capacity,
    graduationTerm: settings.graduation_term,
    needsSetup: false,
  };
}