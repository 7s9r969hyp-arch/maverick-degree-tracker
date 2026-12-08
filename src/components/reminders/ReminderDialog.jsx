import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

export default function ReminderDialog({ open, onOpenChange, subscription, accountEmail, onSaved }) {
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setEmail(subscription?.email || accountEmail || "");
    setPhone(subscription?.phone || "");
    setEmailEnabled(subscription ? subscription.email_enabled !== false : true);
    setSmsEnabled(Boolean(subscription?.sms_enabled));
    setConsent(Boolean(subscription?.consented_at));
    setError("");
  }, [open, subscription, accountEmail]);

  const save = async () => {
    if (!emailEnabled && !smsEnabled) {
      setError("Choose email, text, or both.");
      return;
    }
    if (emailEnabled && !email.trim()) {
      setError("Add an email address for your reminders.");
      return;
    }
    if (smsEnabled && !phone.trim()) {
      setError("Add a mobile number for text reminders.");
      return;
    }
    if (!consent) {
      setError("Please agree to receive the reminders first.");
      return;
    }

    setSaving(true);
    setError("");
    const payload = {
      email: email.trim(),
      phone: phone.trim(),
      email_enabled: emailEnabled,
      sms_enabled: smsEnabled,
      active: true,
    };

    try {
      const saved = subscription?.id
        ? await base44.entities.ReminderSubscription.update(subscription.id, payload)
        : await base44.entities.ReminderSubscription.create({
            ...payload,
            consented_at: new Date().toISOString(),
            sent_keys: [],
          });
      onSaved(saved);
      onOpenChange(false);
    } catch (e) {
      setError("Could not save your reminder settings.");
    } finally {
      setSaving(false);
    }
  };

  const turnOff = async () => {
    if (!subscription?.id) return;
    setSaving(true);
    try {
      const saved = await base44.entities.ReminderSubscription.update(subscription.id, { active: false });
      onSaved(saved);
      onOpenChange(false);
    } catch (e) {
      setError("Could not turn reminders off.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registration reminders</DialogTitle>
          <DialogDescription>
            Get a heads-up 7 days before, the day before, and on the day registration milestones
            happen.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-1">
          <div className="rounded-lg border p-3">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="email-toggle" className="text-sm font-medium">
                Email
              </Label>
              <Switch id="email-toggle" checked={emailEnabled} onCheckedChange={setEmailEnabled} />
            </div>
            {emailEnabled && (
              <Input
                type="email"
                className="mt-2"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            )}
          </div>

          <div className="rounded-lg border p-3">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="sms-toggle" className="text-sm font-medium">
                Text message
              </Label>
              <Switch id="sms-toggle" checked={smsEnabled} onCheckedChange={setSmsEnabled} />
            </div>
            {smsEnabled && (
              <>
                <Input
                  type="tel"
                  className="mt-2"
                  placeholder="+1 507 555 0123"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Texts start once the app's messaging service is connected in Secrets. Email
                  reminders work right away.
                </p>
              </>
            )}
          </div>

          <label className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <Checkbox
              className="mt-0.5"
              checked={consent}
              onCheckedChange={(v) => setConsent(Boolean(v))}
            />
            <span>
              I agree to receive registration reminder emails and/or text messages from Maverick
              Degree Path. Message frequency varies — up to a few messages per term. Message and
              data rates may apply. Reply STOP to any text to opt out, or turn reminders off here at
              any time.
            </span>
          </label>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          {subscription?.active ? (
            <Button variant="ghost" className="text-destructive" onClick={turnOff} disabled={saving}>
              Turn off
            </Button>
          ) : (
            <span />
          )}
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : subscription?.active ? "Update reminders" : "Turn on reminders"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}