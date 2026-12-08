import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Bell, BellRing } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import ReminderDialog from "./ReminderDialog";

export default function ReminderOptIn() {
  const { user } = useAuth();
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const list = await base44.entities.ReminderSubscription.list("-created_date", 1);
        setSubscription(list[0] || null);
      } catch (e) {
        setSubscription(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const active = Boolean(subscription?.active);

  return (
    <>
      <Button
        variant={active ? "secondary" : "outline"}
        size="sm"
        className="h-8 gap-1.5 text-xs"
        onClick={() => setOpen(true)}
        disabled={loading}
      >
        {active ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
        {active ? "Reminders on" : "Remind me"}
      </Button>
      <ReminderDialog
        open={open}
        onOpenChange={setOpen}
        subscription={subscription}
        accountEmail={user?.email || ""}
        onSaved={setSubscription}
      />
    </>
  );
}