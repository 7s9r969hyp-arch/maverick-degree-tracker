import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { sendSms } from '../../shared/sms.ts';

const APP_URL = 'https://mav-degree-path.base44.app';
const OFFSETS = [7, 1, 0];

const EVENTS = [
  ['priority_start', 'Priority registration opens'],
  ['regular_start', 'Regular registration opens'],
  ['open_registration', 'Registration opens to all students'],
  ['classes_start', 'First day of classes'],
  ['add_drop_deadline', 'Last day to add or drop a full-term course'],
  ['withdraw_deadline', 'Last day to withdraw from a full-term course'],
];

function parseDate(value) {
  if (!value) return null;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function daysUntil(value) {
  const d = parseDate(value);
  if (!d) return null;
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((d.getTime() - today) / 86400000);
}

function formatDate(value) {
  const d = parseDate(value);
  if (!d) return '';
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function nextTerm(terms) {
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const dated = (terms || []).filter((t) => parseDate(t.classes_start) || parseDate(t.withdraw_deadline));
  const upcoming = dated
    .filter((t) => {
      const end = parseDate(t.withdraw_deadline) || parseDate(t.classes_start);
      return end && end.getTime() >= today;
    })
    .sort((a, b) => (parseDate(a.classes_start) || 0) - (parseDate(b.classes_start) || 0));
  return upcoming[0] || null;
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const terms = await base44.asServiceRole.entities.TermCalendar.list('classes_start', 50);
    const term = nextTerm(terms);
    if (!term) return Response.json({ ok: true, sent: 0, note: 'No upcoming term on the calendar' });

    const termKey = term.term_code || term.term_name;

    const due = [];
    for (const [field, label] of EVENTS) {
      const days = daysUntil(term[field]);
      if (days === null) continue;
      for (const offset of OFFSETS) {
        if (days !== offset) continue;
        due.push({ field, label, date: term[field], offset, key: `${termKey}:${field}:${offset}` });
      }
    }

    if (due.length === 0) {
      return Response.json({ ok: true, sent: 0, term: term.term_name, note: 'Nothing due today' });
    }

    const subscriptions = await base44.asServiceRole.entities.ReminderSubscription.filter({ active: true }, '-created_date', 200);

    let emailsSent = 0;
    let textsSent = 0;
    const failures = [];

    for (const sub of subscriptions) {
      const alreadySent = Array.isArray(sub.sent_keys) ? sub.sent_keys : [];
      const pending = due.filter((d) => !alreadySent.includes(d.key));
      if (pending.length === 0) continue;

      const delivered = [];
      for (const event of pending) {
        const when = event.offset === 0 ? 'Today' : event.offset === 1 ? 'Tomorrow' : `In ${event.offset} days`;
        const line = `${when}: ${event.label} for ${term.term_name} (${formatDate(event.date)}).`;

        if (sub.email_enabled && sub.email) {
          try {
            await base44.asServiceRole.integrations.Core.SendEmail({
              to: sub.email,
              subject: `${event.label} — ${term.term_name}`,
              body: `${line}\n\nOpen your degree audit to review what you still need: ${APP_URL}\n\nYou are receiving this because you turned on registration reminders in Maverick Degree Path. You can turn them off from the registration window card at any time.`,
              category: 'transactional',
            });
            emailsSent += 1;
            delivered.push(event.key);
          } catch (error) {
            failures.push({ email: sub.email, reason: error.message || 'email_failed' });
          }
        }

        if (sub.sms_enabled && sub.phone) {
          const sms = await sendSms(sub.phone, `${line} - Maverick Degree Path. Reply STOP to opt out.`);
          if (sms.ok) {
            textsSent += 1;
            delivered.push(event.key);
          } else {
            failures.push({ phone: sub.phone, reason: sms.reason });
          }
        }
      }

      if (delivered.length > 0) {
        const nextKeys = [...new Set([...alreadySent, ...delivered])].slice(-60);
        await base44.asServiceRole.entities.ReminderSubscription.update(sub.id, { sent_keys: nextKeys });
      }
    }

    return Response.json({
      ok: true,
      term: term.term_name,
      due: due.map((d) => d.label),
      subscriptions: subscriptions.length,
      emailsSent,
      textsSent,
      failures,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}