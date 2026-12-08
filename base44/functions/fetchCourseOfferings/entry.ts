import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

const CURRENT_URL = 'https://secure2.mnsu.edu/ClassSchedule/';
const ARCHIVE_URL = 'https://secure2.mnsu.edu/ClassSchedule/Archive';
const SEASONS = ['Spring', 'Summer', 'Fall'];
const TERMS_BACK = 9;

function stripTags(value) {
  return String(value)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function termCode(season, year) {
  if (season === 'Spring') return `${year}5`;
  if (season === 'Summer') return `${year + 1}1`;
  return `${year + 1}3`;
}

function recentTerms(count) {
  const now = new Date();
  const month = now.getUTCMonth();
  const year = now.getUTCFullYear();
  const current = month <= 4 ? year * 3 : month <= 6 ? year * 3 + 1 : year * 3 + 2;
  const out = [];
  for (let i = 0; i < count && current - i >= 0; i += 1) {
    const index = current - i;
    const season = SEASONS[index % 3];
    const y = Math.floor(index / 3);
    out.push({ season, year: y, label: `${season} ${y}`, code: termCode(season, y) });
  }
  return out;
}

async function openSession(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(15000),
  });
  const html = await res.text();
  const token = (html.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/i) || [])[1] || '';
  const cookies = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
    : '';
  const termCodes = [...html.matchAll(/<option value="(\d{5})"/g)].map((m) => m[1]);
  return { token, cookies, termCodes };
}

async function searchTerm(url, session, code, subject) {
  const body = new URLSearchParams({
    __RequestVerificationToken: session.token,
    yrtr: code,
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

// Pulls one course's sections out of the university's results table.
function parseCourse(html, target) {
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
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => stripTags(m[1]));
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

function buildSummary(offerings) {
  const instructorCounts = {};
  const patterns = {};
  let termsWithSections = 0;

  offerings.forEach((offering) => {
    if (!offering.sections || offering.sections.length === 0) return;
    termsWithSections += 1;
    offering.sections.forEach((section) => {
      const name = (section.instructor || '').trim();
      if (name) instructorCounts[name] = (instructorCounts[name] || 0) + 1;
      const pattern = [section.days, section.time].filter(Boolean).join(' ');
      if (pattern) patterns[pattern] = (patterns[pattern] || 0) + 1;
    });
  });

  const sortCounts = (map) =>
    Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, count]) => ({ label, count }));

  return {
    instructors: sortCounts(instructorCounts),
    patterns: sortCounts(patterns),
    termsWithSections,
  };
}

// How often the course ran in each season of the terms checked, projected onto the
// next three terms (the coming year) as an estimated likelihood.
function buildForecast(offerings, terms) {
  const offered = new Set(
    offerings.filter((offering) => (offering.sections || []).length > 0).map((offering) => String(offering.term_code))
  );

  const bySeason = {};
  terms.forEach((term) => {
    const bucket = bySeason[term.season] || (bySeason[term.season] = { checked: 0, offered: 0 });
    bucket.checked += 1;
    if (offered.has(String(term.code))) bucket.offered += 1;
  });

  const order = ['Spring', 'Summer', 'Fall'];
  const upcoming = [];
  const latest = terms[0];
  if (latest) {
    let index = order.indexOf(latest.season);
    let year = latest.year;
    for (let i = 0; i < 3; i += 1) {
      index += 1;
      if (index > 2) {
        index = 0;
        year += 1;
      }
      upcoming.push({ season: order[index], year });
    }
  }

  return upcoming.map((term) => {
    const bucket = bySeason[term.season] || { checked: 0, offered: 0 };
    return {
      season: term.season,
      year: term.year,
      label: `${term.season} ${term.year}`,
      checked: bucket.checked,
      offered: bucket.offered,
      likelihood: bucket.checked > 0 ? Math.round((bucket.offered / bucket.checked) * 100) : null,
    };
  });
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await req.json().catch(() => ({}));
    const raw = String(payload.course_code || '').trim();
    const match = raw.match(/^([A-Za-z]{2,6})\s*(\d{1,3}[A-Za-z]?)$/);
    if (!match) {
      return Response.json({ error: 'Enter a course code such as "CIS 121".' }, { status: 400 });
    }

    const department = match[1].toUpperCase();
    const number = match[2].toUpperCase();
    const courseCode = `${department} ${number}`;
    const target = `${department}${number}`;
    const force = payload.force === true;

    const terms = recentTerms(TERMS_BACK);
    const existing = await base44.entities.CourseOffering.filter({ course_code: courseCode }, '-term_code', 30);
    const have = new Set(existing.map((r) => r.term_code));
    const needed = force ? terms : terms.filter((t) => !have.has(t.code));

    let currentSession = null;
    let archiveSession = null;
    const fetched = [];

    if (needed.length > 0) {
      [currentSession, archiveSession] = await Promise.all([openSession(CURRENT_URL), openSession(ARCHIVE_URL)]);
    }

    const results = await Promise.allSettled(
      needed.map(async (term) => {
        const isCurrent = currentSession.termCodes.includes(term.code);
        const html = await searchTerm(
          isCurrent ? CURRENT_URL : ARCHIVE_URL,
          isCurrent ? currentSession : archiveSession,
          term.code,
          `${department} `
        );
        const parsed = parseCourse(html, target);
        return { term, parsed };
      })
    );

    for (const result of results) {
      if (result.status !== 'fulfilled') continue;
      const { term, parsed } = result.value;
      fetched.push({
        course_code: courseCode,
        course_name: parsed.courseName || '',
        credits: parsed.credits || '',
        term: term.label,
        term_code: term.code,
        sections: parsed.sections,
        source_url: CURRENT_URL,
        fetched_at: new Date().toISOString(),
      });
    }

    // Only cache terms that actually list the course, so a term the university
    // hasn't published yet gets checked again on the next lookup.
    const withSections = fetched.filter((offering) => offering.sections.length > 0);
    if (withSections.length > 0) {
      await base44.asServiceRole.entities.CourseOffering.bulkCreate(withSections);
    }

    const offerings = [...existing, ...withSections]
      .sort((a, b) => String(b.term_code).localeCompare(String(a.term_code)))
      .map((o) => ({
        term: o.term,
        term_code: o.term_code,
        course_name: o.course_name,
        credits: o.credits,
        sections: o.sections || [],
        fetched_at: o.fetched_at,
      }));

    const latest = offerings.find((o) => o.course_name);

    return Response.json({
      course_code: courseCode,
      course_name: latest ? latest.course_name : '',
      credits: latest ? latest.credits : '',
      offerings,
      summary: buildSummary(offerings),
      forecast: buildForecast(offerings, terms),
      termsChecked: terms.length,
      source_url: CURRENT_URL,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}