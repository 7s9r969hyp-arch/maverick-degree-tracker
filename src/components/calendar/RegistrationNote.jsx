import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { CalendarClock, ExternalLink, Info, Pencil } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { pickNextTerm } from "@/lib/termCalendar";
import { Button } from "@/components/ui/button";
import RegistrationWindowList from "./RegistrationWindowList";
import TermDeadlineList from "./TermDeadlineList";
import TermEditDialog from "./TermEditDialog";
import ReminderOptIn from "@/components/reminders/ReminderOptIn";

export default function RegistrationNote() {
  const { user } = useAuth();
  const [term, setTerm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const terms = await base44.entities.TermCalendar.list("classes_start", 50);
        setTerm(pickNextTerm(terms));
      } catch (e) {
        // ignore — note simply stays hidden
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="h-44 animate-pulse rounded-2xl bg-muted" />;
  if (!term) return null;

  const isAdmin = user?.role === "admin";

  return (
    <section className="rounded-2xl border bg-card p-6 shadow-sm">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
            <CalendarClock className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Next registration window
            </h2>
            <p className="text-lg font-semibold tracking-tight leading-tight">
              {term.term_name}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <ReminderOptIn />
          {term.source_url && (
            <a
              href={term.source_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground px-2 py-1 rounded-md hover:bg-muted transition-colors"
            >
              MNSU calendar <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {isAdmin && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setEditing(true)}
              aria-label="Edit term dates"
            >
              <Pencil className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <RegistrationWindowList term={term} />
        <TermDeadlineList term={term} />
      </div>

      <p className="mt-4 flex items-start gap-1.5 border-t pt-3 text-[11px] leading-relaxed text-muted-foreground">
        <Info className="h-3 w-3 mt-0.5 shrink-0" />
        Full-term course dates shown. Short courses, second sessions and summer sessions have
        different deadlines — confirm yours in E-Services.
      </p>

      {isAdmin && (
        <TermEditDialog
          open={editing}
          onOpenChange={setEditing}
          term={term}
          onSaved={setTerm}
        />
      )}
    </section>
  );
}