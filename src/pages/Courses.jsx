import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, BookOpen, ChevronRight, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { courseLink } from "@/lib/courseLink";
import TermCourseBrowser from "@/components/courses/TermCourseBrowser";

const SOURCE_URL = "https://secure2.mnsu.edu/ClassSchedule/";

export default function Courses() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [matches, setMatches] = useState([]);
  const [error, setError] = useState("");

  const findCourse = async () => {
    const text = query.trim();
    if (!text) return;
    setSearching(true);
    setError("");
    setMatches([]);
    try {
      const res = await base44.functions.invoke("searchCourses", { query: text });
      if (res.data?.error) {
        setError(res.data.error);
        return;
      }
      const found = res.data?.results || [];
      if (found.length === 0) {
        setError(`No course matched “${text}”. Try a course code such as ENG 101.`);
        return;
      }
      if (found.length === 1) {
        navigate(courseLink(found[0].course_code));
        return;
      }
      setMatches(found);
    } catch (e) {
      setError("Couldn't search the course catalog. Try again in a moment.");
    } finally {
      setSearching(false);
    }
  };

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
              findCourse();
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ENG 101, English 101, or a course name"
                className="pl-9"
              />
            </div>
            <Button type="submit" disabled={searching || !query.trim()}>
              {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Look up course"}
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

        <TermCourseBrowser />

        {matches.length > 0 && (
          <section className="rounded-2xl border bg-card p-6 shadow-sm">
            <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {matches.length} courses matched — pick one
            </p>
            <div className="flex flex-col gap-1.5">
              {matches.map((match) => (
                <Link
                  key={match.course_code}
                  to={courseLink(match.course_code)}
                  className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg border bg-background px-3 py-2 text-sm transition-colors hover:bg-muted"
                >
                  <span className="font-medium">{match.course_code}</span>
                  <span className="text-muted-foreground">{match.course_name}</span>
                  {match.credits ? (
                    <span className="text-xs text-muted-foreground">· {match.credits} cr</span>
                  ) : null}
                  <ChevronRight className="ml-auto h-4 w-4 text-muted-foreground" />
                </Link>
              ))}
            </div>
          </section>
        )}

        {!searching && matches.length === 0 && !error && (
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