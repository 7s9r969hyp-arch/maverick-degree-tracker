import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Route, Settings2, AlertTriangle, Info, CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildRoadmap } from "@/lib/roadmap";
import RoadmapSettingsDialog from "./RoadmapSettingsDialog";
import CourseCodeLink from "@/components/courses/CourseCodeLink";

export default function RoadmapPanel({ analysis, plannedCourses }) {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const list = await base44.entities.PlanSettings.list("-created_date", 1);
        setSettings(list[0] || null);
      } catch (e) {
        setSettings(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const roadmap = useMemo(
    () => (settings ? buildRoadmap({ analysis, plannedCourses, settings }) : null),
    [analysis, plannedCourses, settings]
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Route className="h-3.5 w-3.5 text-primary" />
          Graduation roadmap
        </h2>
        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setEditing(true)}>
          <Settings2 className="h-3.5 w-3.5" />
          {settings ? settings.graduation_term : "Set graduation term"}
        </Button>
      </div>

      {loading ? (
        <div className="h-24 animate-pulse rounded-xl bg-muted" />
      ) : !settings ? (
        <div className="rounded-xl border border-dashed p-6 text-center">
          <CalendarRange className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">
            Add your proposed graduation term and course load to see a term-by-term plan for the
            courses you still need.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {roadmap?.warnings?.length > 0 && (
            <div className="flex flex-col gap-1.5">
              {roadmap.warnings.map((warning, i) => (
                <p
                  key={i}
                  className={
                    warning.type === "overflow" || warning.type === "past"
                      ? "flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
                      : "flex items-start gap-1.5 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
                  }
                >
                  {warning.type === "overflow" || warning.type === "past" ? (
                    <AlertTriangle className="h-3.5 w-3.5 mt-px shrink-0" />
                  ) : (
                    <Info className="h-3.5 w-3.5 mt-px shrink-0" />
                  )}
                  {warning.text}
                </p>
              ))}
            </div>
          )}

          {roadmap?.plan?.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {roadmap.plan.map((term) => (
                <div key={term.term} className="rounded-xl border bg-background p-4">
                  <div className="flex items-baseline justify-between mb-3">
                    <span className="text-sm font-semibold">{term.term}</span>
                    <span className="text-xs text-muted-foreground">{term.credits} cr</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {term.courses.map((course) => (
                      <div key={course.course_code} className="rounded-lg border bg-muted/20 px-2.5 py-1.5">
                        <div className="flex items-baseline gap-2">
                          <CourseCodeLink code={course.course_code} className="text-sm font-medium" />
                          <span className="ml-auto text-[11px] text-muted-foreground shrink-0">
                            {course.credits} cr
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {course.course_name || course.reason}
                        </p>
                        <p className="text-[10px] uppercase tracking-wide text-muted-foreground/70 truncate">
                          {course.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Ordered by the catalog's own sequence — prerequisite sections first, then by course
            level — with your credit load and graduation term applied. Prerequisite chains and
            term-only offerings aren't stored in this app, so confirm them with your advisor before
            registering.
          </p>
        </div>
      )}

      <RoadmapSettingsDialog
        open={editing}
        onOpenChange={setEditing}
        settings={settings}
        onSaved={setSettings}
      />
    </div>
  );
}