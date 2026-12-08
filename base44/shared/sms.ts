import { secrets } from "base44:runtime";

// Sends one text message through Twilio. Returns { ok, reason } instead of throwing
// so a single bad number never stops the rest of a reminder run.
export async function sendSms(to: string, body: string) {
  const sid = secrets.get("TWILIO_ACCOUNT_SID");
  const token = secrets.get("TWILIO_AUTH_TOKEN");
  const from = secrets.get("TWILIO_FROM_NUMBER");
  if (!sid || !token || !from) return { ok: false, reason: "sms_not_configured" };

  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${sid}:${token}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, From: from, Body: body }).toString(),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return { ok: false, reason: `twilio_${res.status}` };
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: error.message || "sms_failed" };
  }
}