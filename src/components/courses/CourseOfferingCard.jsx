import React from "react";
import { CalendarDays } from "lucide-react";

export default function CourseOfferingCard({ offering }) {
  const sections = offering.sections || [];

  return (
    <div className="rounded-xl border bg-background p-4">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <span className="text-sm font-semibold flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
          {offering.term}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {sections.length > 0
            ? `${sections.length} section${sections.length === 1 ? "" : "s"}`
            : "No sections listed"}
        </span>
      </div>

      {sections.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          The university didn't publish this course for {offering.term}.
        </p>
      ) : (
        <div className="flex flex-col divide-y">
          {sections.map((section, i) => (
            <div key={`${section.section}-${i}`} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2">
              <span className="text-xs font-medium tabular-nums">
                {section.section ? `Sec ${section.section}` : "Section"}
              </span>
              <span className="text-xs text-muted-foreground">
                {[section.days, section.time].filter(Boolean).join(" · ") || "Arranged"}
              </span>
              <span className="text-xs text-foreground/80">{section.instructor || "Instructor TBA"}</span>
              <span className="ml-auto text-[11px] text-muted-foreground truncate">
                {[section.delivery, section.room].filter(Boolean).join(" · ")}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}