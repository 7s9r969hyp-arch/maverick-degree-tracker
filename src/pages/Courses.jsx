import React, { useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, BookOpen, ExternalLink, Loader2, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import CourseOfferingCard from "@/components/courses/CourseOfferingCard";

const SOURCE_URL = "https://secure2.mnsu.edu/ClassSchedule/";

export default function Courses() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const lookup = async (force = false) => {
    const code = query.trim();
    if (!code) return;
    if (force) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const res = await base44.functions.invoke("fetchCourseOfferings", { course_code: code, force });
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

  const offerings = result?.offerings || [];
  const instructors = result?.summary?.instructors || [];
  const patterns = result?.summary?.patterns || [];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-background">
      <header className="border-b bg-background/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-5 py-4 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-primary flex items-center justify-center">
            <BookOpen className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-base font-semibold leading-tight">Course schedule history</h1>
            <p className="text-xs text-muted-foreground">Instructors and meeting times, past and present</p>
          </div>
          <Link
            to="/"
            className="ml-auto inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Degree audit
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-8 flex flex-col gap-6">
        <section className="rounded-2xl border bg-card p-6 shadow-sm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookup(false);
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Course code, e.g. CIS 121"
                className="pl-9 uppercase placeholder:normal-case"
              />
            </div>
            <Button type="submit" disabled={loading || !query.trim()}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Look up course"}
            </Button>
          </form>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Pulled from the{" "}
            <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="underline hover:text-foreground">
              MNSU class schedule
            </a>{" "}
            — current terms plus the last few past terms. Past terms are cached after the first
            lookup.
          </p>
          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        </section>

        {loading && (
          <div className="flex flex-col gap-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        )}

        {!loading && result && (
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
                <Button variant="outline" size="sm" onClick={() => lookup(true)} disabled={refreshing}>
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
        )}

        {!loading && !result && !error && (
          <div className="text-center py-16">
            <BookOpen className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground">
              Look up a course to see who teaches it and when it usually runs.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}