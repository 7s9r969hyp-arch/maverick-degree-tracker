import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const SCHEDULE_URL = 'https://secure2.mnsu.edu/ClassSchedule/';

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// The schedule page lists every subject as "ENG => English (ENG)", which is how a
// title such as "English 101" becomes the course code "ENG 101".
async function loadDepartments() {
  try {
    const res = await fetch(SCHEDULE_URL, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(12000),
    });
    const html = await res.text();
    const map = {};
    for (const option of html.matchAll(/<option value="([^"]*)"[^>]*>([^<]*)<\/option>/gi)) {
      const code = option[1].trim().toUpperCase();
      const label = option[2].trim();
      if (!/^[A-Z]{2,6}$/.test(code) || !label) continue;
      const name = label.replace(/\s*\([^)]*\)\s*$/, '').trim();
      if (name) map[normalize(name)] = code;
    }
    return map;
  } catch (error) {
    return {};
  }
}

// Course codes and titles come from the program requirement catalog, so a course
// name search works without scraping every subject's schedule.
async function loadCatalog(base44) {
  const all = [];
  let cursor = null;
  do {
    const page = await base44.asServiceRole.entities.Requirement.list({
      sort: 'course_code',
      limit: 2000,
      cursor,
    });
    all.push(...page.items);
    cursor = page.next_cursor;
  } while (cursor && all.length < 12000);

  const byCode = new Map();
  for (const record of all) {
    const code = String(record.course_code || '').trim().toUpperCase();
    if (!code) continue;
    const existing = byCode.get(code);
    if (!existing) {
      byCode.set(code, {
        course_code: code,
        course_name: record.course_name || '',
        credits: record.credits ?? null,
      });
    } else if (!existing.course_name && record.course_name) {
      existing.course_name = record.course_name;
    }
  }
  return [...byCode.values()];
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await req.json().catch(() => ({}));
    const raw = String(payload.query || '').replace(/\s+/g, ' ').trim();
    if (raw.length < 2) {
      return Response.json({ error: 'Enter a course code or name.' }, { status: 400 });
    }

    const [departments, catalog] = await Promise.all([loadDepartments(), loadCatalog(base44)]);
    const byCode = new Map(catalog.map((course) => [course.course_code, course]));
    const results = [];

    const add = (code, name, credits) => {
      if (!code || results.some((r) => r.course_code === code)) return;
      results.push({ course_code: code, course_name: name || '', credits: credits ?? null });
    };

    // 1) A course code typed directly: "ENG 101" or "eng101".
    const codeMatch = raw.match(/^([A-Za-z]{2,6})\s*(\d{1,3}[A-Za-z]?)$/);
    if (codeMatch) {
      const code = `${codeMatch[1].toUpperCase()} ${codeMatch[2].toUpperCase()}`;
      const known = byCode.get(code);
      add(code, known?.course_name, known?.credits);
    }

    // 2) A catalog-style title: "English 101" -> ENG 101.
    if (results.length === 0) {
      const titleMatch = raw.match(/^(.+?)\s+(\d{1,3}[A-Za-z]?)$/);
      if (titleMatch) {
        const department = departments[normalize(titleMatch[1])];
        if (department) {
          const code = `${department} ${titleMatch[2].toUpperCase()}`;
          const known = byCode.get(code);
          add(code, known?.course_name, known?.credits);
        }
      }
    }

    // 3) A course name: "Foundations of Writing and Rhetoric".
    if (results.length === 0) {
      const tokens = normalize(raw).split(' ').filter((token) => token.length > 1);
      const full = normalize(raw);
      if (tokens.length > 0) {
        const scored = [];
        for (const course of catalog) {
          const name = normalize(course.course_name);
          if (!name) continue;
          let hits = 0;
          for (const token of tokens) {
            if (name.includes(token)) hits += 1;
            else if (token.length > 4 && name.includes(token.slice(0, 4))) hits += 0.5;
          }
          if (hits === 0) continue;
          const score =
            hits / tokens.length + (full.length > 3 && name.includes(full) ? 2 : 0) + (name.startsWith(tokens[0]) ? 0.5 : 0);
          scored.push({ course, score });
        }
        scored.sort(
          (a, b) => b.score - a.score || a.course.course_code.localeCompare(b.course.course_code)
        );
        scored.slice(0, 8).forEach(({ course }) => add(course.course_code, course.course_name, course.credits));
      }
    }

    return Response.json({ query: raw, results });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}