import React, { useState } from "react";
import { CalendarDays, ChevronDown, Clock, MapPin, User } from "lucide-react";
import { cn } from "@/lib/utils";

function groupByInstructor(sections) {
  const groups = new Map();
  sections.forEach((section) => {
    const name = (section.instructor || "").trim() || "Instructor TBA";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(section);
  });
  return [...groups.entries()]
    .map(([name, list]) => ({ name, sections: list }))
    .sort((a, b) => b.sections.length - a.sections.length || a.name.localeCompare(b.name));
}

function statusTone(status) {
  const value = (status || "").toLowerCase();
  if (value.includes("open")) return "text-emerald-600";
  if (value.includes("closed")) return "text-rose-600";
  if (value.includes("wait")) return "text-amber-600";
  return "text-muted-foreground";
}

function SectionRow({ section }) {
  const meeting = [section.days, section.time].filter(Boolean).join(" · ") || "Arranged";
  const place = [section.room, section.delivery].filter(Boolean).join(" · ");

  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[auto_1fr_auto] sm:items-baseline sm:gap-4">
      <span className="text-xs font-medium tabular-nums">
        {section.section ? `Sec ${section.section}` : "Section"}
      </span>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" /> {meeting}
        </span>
        {place && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3" /> {place}
          </span>
        )}
      </div>
      <span className={cn("text-[11px] font-medium sm:text-right", statusTone(section.status))}>
        {section.status || ""}
      </span>
    </div>
  );
}

export default function CourseOfferingCard({ offering }) {
  const sections = offering.sections || [];
  const instructors = groupByInstructor(sections);
  const [open, setOpen] = useState([]);

  const toggle = (name) =>
    setOpen((prev) => (prev.includes(name) ? prev.filter((entry) => entry !== name) : [...prev, name]));

  return (
    <div className="rounded-xl border bg-background p-4">
      <div className="flex items-baseline justify-between gap-3 mb-3">
        <span className="text-sm font-semibold flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" />
          {offering.term}
          {offering.open_for_registration && (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-700">
              Registration open
            </span>
          )}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {sections.length > 0
            ? `${instructors.length} instructor${instructors.length === 1 ? "" : "s"} · ${sections.length} section${
                sections.length === 1 ? "" : "s"
              }`
            : "No sections listed"}
        </span>
      </div>

      {sections.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          The university didn't publish this course for {offering.term}.
        </p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {instructors.map((group) => {
            const expanded = open.includes(group.name);
            return (
              <div key={group.name} className="rounded-lg border bg-card/60">
                <button
                  type="button"
                  onClick={() => toggle(group.name)}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-muted/50 transition-colors rounded-lg"
                >
                  <User className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="text-sm font-medium">{group.name}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {group.sections.length} section{group.sections.length === 1 ? "" : "s"}
                  </span>
                  <ChevronDown
                    className={cn(
                      "ml-auto h-4 w-4 text-muted-foreground transition-transform",
                      expanded && "rotate-180"
                    )}
                  />
                </button>
                {expanded && (
                  <div className="divide-y border-t px-3 pb-1">
                    {group.sections.map((section, index) => (
                      <SectionRow key={`${section.section}-${index}`} section={section} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}