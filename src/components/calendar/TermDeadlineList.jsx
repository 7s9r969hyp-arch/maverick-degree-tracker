import React from "react";
import { formatDate } from "@/lib/termCalendar";

function Row({ label, value, note }) {
  if (!value) return null;
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="text-sm text-muted-foreground">
        {label}
        {note && <span className="text-[11px] text-muted-foreground/70"> {note}</span>}
      </span>
      <span className="text-sm font-medium tabular-nums text-right">{value}</span>
    </div>
  );
}

export default function TermDeadlineList({ term }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
        Term dates
      </h3>
      <div className="divide-y">
        <Row label="First day of classes" value={formatDate(term.classes_start)} />
        <Row
          label="Last day to add or drop"
          note="schedule change"
          value={formatDate(term.add_drop_deadline)}
        />
        <Row
          label="Last day to change grading method"
          note="P/N"
          value={formatDate(term.grading_method_deadline)}
        />
        <Row label="Last day to withdraw" value={formatDate(term.withdraw_deadline)} />
      </div>
    </div>
  );
}