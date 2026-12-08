import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import {
  CURRENT_URL,
  ARCHIVE_URL,
  openSession,
  searchTerm,
  parseCourseList,
} from '../../shared/mnsuSchedule.ts';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await req.json().catch(() => ({}));
    const termCode = String(payload.term_code || '').trim();
    const subject = String(payload.subject || '').trim();

    const [currentSession, archiveSession] = await Promise.all([openSession(CURRENT_URL), openSession(ARCHIVE_URL)]);

    if (!termCode || !subject) {
      return Response.json({
        terms: currentSession.terms,
        subjects: currentSession.subjects,
      });
    }

    const onCurrent = currentSession.terms.some((term) => term.code === termCode);
    const session = onCurrent ? currentSession : archiveSession;
    const html = await searchTerm(onCurrent ? CURRENT_URL : ARCHIVE_URL, session, termCode, subject);
    const courses = parseCourseList(html);
    const termLabel = (onCurrent ? currentSession.terms : archiveSession.terms).find((t) => t.code === termCode)?.label;

    return Response.json({
      term_code: termCode,
      term_label: termLabel || termCode,
      subject,
      courses,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}