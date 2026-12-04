import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';

const isRangeCode = (code) => /^[A-Za-z]+\s*\d+\s*(-|\+)/.test(code || '');

function groupProblems(reqs) {
  const groups = {};
  let required = 0;
  reqs.forEach((r) => {
    if (r.requirement_type === 'elective' && r.elective_group) {
      const g = groups[r.elective_group] || (groups[r.elective_group] = { min: 0, available: 0, hasRange: false });
      g.min = Math.max(g.min, r.group_min_credits || 0);
      g.available += (r.credits || 0);
      if (isRangeCode(r.course_code)) g.hasRange = true;
    } else {
      required += (r.credits || 0);
    }
  });
  const problems = [];
  const shortGroups = [];
  Object.entries(groups).forEach(([label, g]) => {
    if (!g.hasRange && g.available < g.min) {
      problems.push(`"${label}" requires ${g.min} credits but only ${g.available} credits of course options were listed`);
      shortGroups.push({ label, min: g.min, available: g.available });
    }
  });
  return { problems, required, shortGroups };
}

const schema = {
  type: 'object',
  properties: {
    requirements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          course_code: { type: 'string' },
          course_name: { type: 'string' },
          credits: { type: 'number' },
          category: { type: 'string' },
          requirement_type: { type: 'string', enum: ['required', 'elective'] },
          elective_group: { type: 'string' },
          group_min_credits: { type: 'number' }
        },
        required: ['course_code', 'credits', 'category', 'requirement_type']
      }
    }
  },
  required: ['requirements']
};

function buildPrompt(program, correction) {
  const typeLabel = program.degree_type === 'Minor' ? 'minor'
    : program.degree_type === 'Certificate' ? 'certificate' : 'major';

  return `Look up the official program requirements for "${program.name}" (${program.degree_type}, a ${typeLabel}${program.total_credits ? `, catalog total ${program.total_credits} credits` : ''}) at Minnesota State University, Mankato in the undergraduate catalog at https://www.mnsu.edu/academic-catalog/undergraduate/. Find the program page (e.g. accounting-bs, dance-minor, networking-technologies-cert).

Return EVERY course listed in the program requirements:
- required sections (Major Common Core, Prerequisites to the Major, Required General Education, etc.)
- elective sections ("Choose N Credit(s)") — list ALL the course options offered in that section, not a sample

For EACH course return:
- course_code: e.g. "CIS 360" (space between letters and number)
- course_name: full catalog course name
- credits: credits for that course
- category: the section heading exactly as it appears on the catalog page
- requirement_type: "required" for mandatory courses, "elective" for courses chosen from a list
- elective_group: for electives, the section heading as the group label; omit for required courses
- group_min_credits: for elective groups, the number in "Choose N Credit(s)."; omit for required courses

Section headings decide the type: sections such as "Major Common Core", "Prerequisites to the Major", "Required General Education", "Professional Education" and any other heading that does not say "Choose" list mandatory courses, so mark those "required" and never move them into an elective group. Only a section that says "Choose N Credit(s)" is an elective group.

CRITICAL: for every elective group the total credits of the course options you list MUST be at least the group's "Choose N Credit(s)" amount, because a student must be able to reach N credits from the options. If a group says "Choose 12 Credit(s)", list every option so their credits add up to 12 or more.${correction ? `

Your previous answer was incomplete: ${correction}
Return the complete list again, adding the missing course options.` : ''}

Return a JSON object with a "requirements" array.`;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const programIds = body.program_ids;
    if (!Array.isArray(programIds) || programIds.length === 0) {
      return Response.json({ error: 'program_ids array is required' }, { status: 400 });
    }
    if (programIds.length > 8) {
      return Response.json({ error: 'Max 8 programs per call' }, { status: 400 });
    }

    const majors = await base44.asServiceRole.entities.Major.list('name', 500);
    const programs = majors.filter((m) => programIds.includes(m.id));
    if (programs.length === 0) {
      return Response.json({ error: 'No matching programs found' }, { status: 404 });
    }

    const results = [];

    for (const program of programs) {
      let reqs = [];
      let problems = ['no requirements returned'];
      let hardProblems = ['no requirements returned'];
      let attempts = 0;

      while (attempts < 2) {
        const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
          prompt: buildPrompt(program, attempts > 0 ? problems.join('; ') : ''),
          add_context_from_internet: true,
          model: 'gemini_3_flash',
          response_json_schema: schema
        });

        const seen = new Set();
        reqs = (result.requirements || [])
          .filter((r) => r && r.course_code && r.credits)
          .map((r) => ({
            major_id: program.id,
            category: r.category || 'Program Requirements',
            course_code: String(r.course_code).trim().toUpperCase(),
            course_name: r.course_name || '',
            credits: Number(r.credits),
            requirement_type: r.requirement_type === 'elective' ? 'elective' : 'required',
            elective_group: r.requirement_type === 'elective' ? (r.elective_group || r.category || 'Electives') : null,
            group_min_credits: r.requirement_type === 'elective' ? Number(r.group_min_credits) || null : null
          }))
          .filter((r) => {
            const key = `${r.course_code}|${r.elective_group || ''}|${r.category}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });

        const check = groupProblems(reqs);
        hardProblems = check.problems.length > 0 ? check.problems : (reqs.length === 0 ? ['no requirements returned'] : []);
        const softProblems = hardProblems.length === 0 && check.required === 0
          ? ['no required core courses were listed; list the Major Common Core courses as required']
          : [];
        problems = [...hardProblems, ...softProblems];
        if (problems.length === 0) break;
        attempts++;
      }

      if (hardProblems.length > 0) {
        const shortGroups = groupProblems(reqs).shortGroups;
        for (const group of shortGroups) {
          const existing = reqs.filter((r) => r.elective_group === group.label);
          if (existing.length === 0) continue;
          const category = existing[0].category;
          const topUp = await base44.asServiceRole.integrations.Core.InvokeLLM({
            prompt: `On the Minnesota State University, Mankato undergraduate catalog page for "${program.name}" there is a section titled "${group.label}" that says "Choose ${group.min} Credit(s)". List EVERY course offered in that section (all the course options, not a sample), so the credits of the listed courses add up to at least ${group.min}.
For each course give: course_code (e.g. "ENG 436W"), course_name, credits, category "${category}", requirement_type "elective", elective_group "${group.label}", group_min_credits ${group.min}.
Return a JSON object with a "requirements" array.`,
            add_context_from_internet: true,
            model: 'gemini_3_flash',
            response_json_schema: schema
          });
          const seen = new Set(existing.map((r) => r.course_code));
          (topUp.requirements || []).forEach((r) => {
            if (!r || !r.course_code || !r.credits) return;
            const code = String(r.course_code).trim().toUpperCase();
            if (seen.has(code)) return;
            seen.add(code);
            reqs.push({
              major_id: program.id,
              category,
              course_code: code,
              course_name: r.course_name || '',
              credits: Number(r.credits),
              requirement_type: 'elective',
              elective_group: group.label,
              group_min_credits: group.min
            });
          });
        }
        hardProblems = groupProblems(reqs).problems;
      }

      if (hardProblems.length > 0) {
        results.push({ program: program.name, status: 'failed', problems: hardProblems, kept: 'existing requirements left untouched' });
        continue;
      }

      await base44.asServiceRole.entities.Requirement.deleteMany({ major_id: program.id });
      await base44.asServiceRole.entities.Requirement.bulkCreate(reqs);
      results.push({ program: program.name, degree_type: program.degree_type, status: 'repaired', count: reqs.length });
    }

    return Response.json({ results });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}