import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import {
  CURRENT_URL,
  ARCHIVE_URL,
  openSession,
  searchTerm,
  parseCourseSections,
} from '../../shared/mnsuSchedule.ts';

const PAST_TERMS_BACK = 9;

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

function withSeason(term) {
  const match = term.label.match(/^(Spring|Summer|Fall)\s+(\d{4})$/i);
  return {
    ...term,
    season: match ? match[1][0].toUpperCase() + match[1].slice(1).toLowerCase() : '',
    year: match ? Number(match[2]) : 0,
  };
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

    const [currentSession, archiveSession] = await Promise.all([openSession(CURRENT_URL), openSession(ARCHIVE_URL)]);

    // Terms the university is publishing right now (current + open for registration),
    // then the most recent past terms from the archive.
    const activeTerms = currentSession.terms.map(withSeason);
    const pastTerms = archiveSession.terms.slice(0, PAST_TERMS_BACK).map(withSeason);
    const terms = [...activeTerms, ...pastTerms];
    const activeCodes = new Set(activeTerms.map((t) => t.code));

    if (terms.length === 0) {
      return Response.json({ error: 'Could not read the university term list. Try again in a moment.' }, { status: 502 });
    }

    const existing = await base44.entities.CourseOffering.filter({ course_code: courseCode }, '-term_code', 60);
    const byTerm = new Map();
    existing.forEach((record) => {
      const key = String(record.term_code);
      const kept = byTerm.get(key);
      if (!kept || String(record.fetched_at || '') > String(kept.fetched_at || '')) byTerm.set(key, record);
    });

    // Terms open for registration are always re-checked so newly published sections and
    // last-minute changes show up; past terms are cached after the first lookup.
    const needed = terms.filter((term) => {
      const key = String(term.code);
      if (force) return true;
      if (activeCodes.has(key)) return true;
      return !byTerm.has(key);
    });

    const results = await Promise.allSettled(
      needed.map(async (term) => {
        const onCurrent = activeCodes.has(String(term.code));
        const html = await searchTerm(
          onCurrent ? CURRENT_URL : ARCHIVE_URL,
          onCurrent ? currentSession : archiveSession,
          term.code,
          `${department} `
        );
        const parsed = parseCourseSections(html, target);
        return { term, parsed };
      })
    );

    const toCreate = [];
    const toUpdate = [];

    for (const result of results) {
      if (result.status !== 'fulfilled') continue;
      const { term, parsed } = result.value;
      const key = String(term.code);
      if (parsed.sections.length === 0) continue;
      const record = {
        course_code: courseCode,
        course_name: parsed.courseName || '',
        credits: parsed.credits || '',
        term: term.label,
        term_code: term.code,
        sections: parsed.sections,
        source_url: CURRENT_URL,
        fetched_at: new Date().toISOString(),
      };
      const previous = byTerm.get(key);
      if (previous) {
        toUpdate.push({ id: previous.id, ...record });
        byTerm.set(key, { ...previous, ...record });
      } else {
        toCreate.push(record);
        byTerm.set(key, record);
      }
    }

    if (toCreate.length > 0) {
      const created = await base44.asServiceRole.entities.CourseOffering.bulkCreate(toCreate);
      (created || []).forEach((record) => byTerm.set(String(record.term_code), record));
    }
    if (toUpdate.length > 0) {
      await base44.asServiceRole.entities.CourseOffering.bulkUpdate(toUpdate);
    }

    const offerings = [...byTerm.values()]
      .sort((a, b) => String(b.term_code).localeCompare(String(a.term_code)))
      .map((o) => ({
        term: o.term,
        term_code: o.term_code,
        course_name: o.course_name,
        credits: o.credits,
        sections: o.sections || [],
        fetched_at: o.fetched_at,
        open_for_registration: activeCodes.has(String(o.term_code)),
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
      active_terms: activeTerms.map((t) => t.label),
      source_url: CURRENT_URL,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}