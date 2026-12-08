import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { ExternalLink, Loader2, Users } from "lucide-react";
import CourseOfferingCard from "@/components/courses/CourseOfferingCard";
import OfferingForecast from "@/components/courses/OfferingForecast";

const SOURCE_URL = "https://secure2.mnsu.edu/ClassSchedule/";

export default function CourseDetails({ courseCode }) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = async (force = false) => {
    if (!courseCode) return;
    if (force) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await base44.functions.invoke("fetchCourseOfferings", {
        course_code: courseCode,
        force,
      });
      if (res.data?.error) {
        setError(res.data.error);
        setResult(null);
      } else {
        setResult(res.data);
      }
    } catch (e) {
      setError("Couldn't reach the university class schedule. Try again in a moment.");
      setResult(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setResult(null);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseCode]);

  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <p className="text-sm text-destructive">{error}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => load()}>
          Try again
        </Button>
      </section>
    );
  }

  if (!result) return null;

  const offerings = result.offerings || [];
  const instructors = result.summary?.instructors || [];
  const patterns = result.summary?.patterns || [];

  return (
    <>
      <section className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{result.course_code}</h2>
            <p className="text-sm text-muted-foreground">
              {result.course_name || "Course name not listed"}
              {result.credits ? ` · ${result.credits}` : ""}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => load(true)}
            disabled={refreshing}
          >
            {refreshing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Refresh from MNSU"}
          </Button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5 flex items-center gap-1.5">
              <Users className="h-3 w-3" /> Recently taught by
            </p>
            {instructors.length === 0 ? (
              <p className="text-xs text-muted-foreground">No instructors listed yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {instructors.map((person) => (
                  <span
                    key={person.label}
                    className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 text-xs"
                  >
                    {person.label}
                    <span className="text-muted-foreground">{person.count}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
              Usual meeting times
            </p>
            {patterns.length === 0 ? (
              <p className="text-xs text-muted-foreground">No meeting patterns listed yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {patterns.map((pattern) => (
                  <span
                    key={pattern.label}
                    className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 text-xs"
                  >
                    {pattern.label}
                    <span className="text-muted-foreground">{pattern.count}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <OfferingForecast forecast={result.forecast} termsChecked={result.termsChecked} />

      <div className="flex flex-col gap-3">
        {offerings.map((offering) => (
          <CourseOfferingCard key={offering.term_code} offering={offering} />
        ))}
        {offerings.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">
            No offerings found for that course in the last {result.termsChecked} terms.
          </p>
        )}
      </div>

      <a
        href={SOURCE_URL}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground self-start"
      >
        Open the full MNSU class schedule <ExternalLink className="h-3 w-3" />
      </a>
    </>
  );
}