export const CURRENT_URL = 'https://secure2.mnsu.edu/ClassSchedule/';
export const ARCHIVE_URL = 'https://secure2.mnsu.edu/ClassSchedule/Archive';

export function stripTags(value) {
  return String(value)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

// Opens a schedule page and reads its own term + department lists, so the app always
// follows whatever terms the university is publishing (including the ones open for
// registration) instead of guessing them from today's date.
export async function openSession(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(15000),
  });
  const html = await res.text();
  const token = (html.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/i) || [])[1] || '';
  const cookies = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
    : '';

  const options = [...html.matchAll(/<option[^>]*value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/gi)]
    .map((m) => ({ value: m[1], label: stripTags(m[2]) }));

  const terms = [];
  const subjects = [];
  options.forEach((option) => {
    if (/^\d{5}$/.test(option.value)) {
      if (/^(Spring|Summer|Fall)\s+\d{4}$/i.test(option.label)) {
        terms.push({ code: option.value, label: option.label });
      }
      return;
    }
    if (/^[A-Z]{2,5}\s*$/.test(option.value) && option.label) {
      subjects.push({ code: option.value.trim(), label: option.label });
    }
  });

  return { token, cookies, terms, subjects };
}

export async function searchTerm(url, session, termCode, subject) {
  const body = new URLSearchParams({
    __RequestVerificationToken: session.token,
    yrtr: termCode,
    subj: subject,
    division_code: '',
    campusId: '1',
    classLevelId: '',
    courseNumber: '',
    courseId: '',
    startTimeId: '',
    endTimeId: '',
    days: '',
    Command: 'All Sections',
  });
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'Mozilla/5.0',
      Cookie: session.cookies,
      Referer: url,
    },
    body: body.toString(),
    signal: AbortSignal.timeout(20000),
  });
  return await res.text();
}

function headingCells(row) {
  const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => stripTags(m[1]));
  return cells;
}

// Pulls one course's sections out of a department results table.
export function parseCourseSections(html, target) {
  const rows = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  const sections = [];
  let courseName = '';
  let credits = '';
  let active = false;

  for (const row of rows) {
    if (/courseSubjectHeading/.test(row)) {
      const text = stripTags(row);
      const match = text.match(/^([A-Z]{2,6})\s*(\d+[A-Z]*)\s*-\s*(.*?)\s*\(([^)]*)\)\s*$/);
      if (!match) {
        active = false;
        continue;
      }
      active = `${match[1]}${match[2]}` === target;
      if (active) {
        courseName = match[3].trim();
        credits = match[4].trim();
      }
      continue;
    }
    if (!active) continue;
    const cells = headingCells(row);
    if (cells.length < 12) continue;
    sections.push({
      section: cells[1],
      delivery: cells[2],
      days: cells[4],
      time: cells[5],
      instructor: cells[8],
      room: cells[7],
      status: cells[11],
    });
  }

  return { courseName, credits, sections };
}

// Every course a department publishes for one term.
export function parseCourseList(html) {
  const rows = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  // The site repeats a course heading whenever it opens a new session block (full term,
  // first half, second half), so sections are merged per course code.
  const byCode = new Map();
  let current = null;

  for (const row of rows) {
    if (/courseSubjectHeading/.test(row)) {
      const text = stripTags(row);
      const match = text.match(/^([A-Z]{2,6})\s*(\d+[A-Z]*)\s*-\s*(.*?)\s*\(([^)]*)\)\s*$/);
      if (!match) {
        current = null;
        continue;
      }
      const code = `${match[1]} ${match[2]}`;
      if (!byCode.has(code)) {
        byCode.set(code, {
          course_code: code,
          course_name: match[3].trim(),
          credits: match[4].trim(),
          sections: 0,
        });
      }
      current = byCode.get(code);
      continue;
    }
    if (!current) continue;
    const cells = row.match(/<td[^>]*>[\s\S]*?<\/td>/gi) || [];
    if (cells.length >= 12) current.sections += 1;
  }

  return [...byCode.values()].sort((a, b) =>
    a.course_code.localeCompare(b.course_code, undefined, { numeric: true })
  );
}