import React from "react";
import { formatDate, formatRange } from "@/lib/termCalendar";

function Row({ label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium tabular-nums text-right">{value}</span>
    </div>
  );
}

export default function RegistrationWindowList({ term }) {
  const creditStarts = (term.credit_level_starts || []).filter((c) => c?.label && c?.date);

  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
        Registration
      </h3>
      <div className="divide-y">
        <Row label="Early registration begins" value={formatDate(term.early_registration)} />
        <Row
          label="Priority registration"
          value={formatRange(term.priority_start, term.priority_end)}
        />
        <Row
          label="Regular registration"
          value={formatRange(term.regular_start, term.regular_end)}
        />
        <Row label="Open to all students" value={formatDate(term.open_registration)} />
      </div>

      {creditStarts.length > 0 && (
        <div className="mt-3 rounded-lg border bg-muted/30 p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground mb-1.5">
            Registration opens by credits earned
          </p>
          <div className="flex flex-col gap-1">
            {creditStarts.map((c, i) => (
              <div key={`${c.label}-${i}`} className="flex items-baseline justify-between gap-3">
                <span className="text-xs text-muted-foreground">{c.label}</span>
                <span className="text-xs font-medium tabular-nums">{formatDate(c.date)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}