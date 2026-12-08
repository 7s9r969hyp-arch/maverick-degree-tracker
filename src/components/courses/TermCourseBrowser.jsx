import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ChevronRight, Loader2, ListTree } from "lucide-react";
import { courseLink } from "@/lib/courseLink";

const selectClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";

export default function TermCourseBrowser() {
  const [terms, setTerms] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [termCode, setTermCode] = useState("");
  const [subject, setSubject] = useState("");
  const [courses, setCourses] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await base44.functions.invoke("listTermCourses", {});
        const loadedTerms = res.data?.terms || [];
        setTerms(loadedTerms);
        setSubjects(res.data?.subjects || []);
        setTermCode(loadedTerms[0]?.code || "");
      } catch (e) {
        setError("Couldn't load the university term list. Try again in a moment.");
      } finally {
        setLoadingOptions(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!termCode || !subject) {
      setCourses([]);
      return;
    }
    setLoading(true);
    setError("");
    (async () => {
      try {
        const res = await base44.functions.invoke("listTermCourses", { term_code: termCode, subject });
        if (res.data?.error) {
          setError(res.data.error);
          setCourses([]);
          return;
        }
        setCourses(res.data?.courses || []);
      } catch (e) {
        setError("Couldn't load the course list for that term.");
        setCourses([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [termCode, subject]);

  return (
    <section className="rounded-2xl border bg-card p-6 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <ListTree className="h-3.5 w-3.5" /> Courses offered in a term
      </h2>
      <p className="mt-1 mb-4 text-xs text-muted-foreground">
        Every course the university is publishing for the term you pick, including the terms open for
        registration right now.
      </p>

      {loadingOptions ? (
        <div className="h-10 animate-pulse rounded-lg bg-muted" />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <select value={termCode} onChange={(e) => setTermCode(e.target.value)} className={selectClass}>
            {terms.map((term) => (
              <option key={term.code} value={term.code}>
                {term.label}
              </option>
            ))}
          </select>
          <select value={subject} onChange={(e) => setSubject(e.target.value)} className={selectClass}>
            <option value="">Select a department</option>
            {subjects.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}

      {loading && (
        <div className="mt-4 flex flex-col gap-1.5">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      )}

      {!loading && courses.length > 0 && (
        <div className="mt-4 flex max-h-96 flex-col gap-1.5 overflow-y-auto pr-1">
          {courses.map((course) => (
            <Link
              key={course.course_code}
              to={courseLink(course.course_code)}
              className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-lg border bg-background px-3 py-2 text-sm transition-colors hover:bg-muted"
            >
              <span className="font-medium">{course.course_code}</span>
              <span className="text-muted-foreground truncate">{course.course_name}</span>
              <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                {course.credits}
                {course.sections > 0 ? ` · ${course.sections} section${course.sections === 1 ? "" : "s"}` : ""}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </div>
      )}

      {!loading && !error && subject && courses.length === 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          That department has no courses published for this term.
        </p>
      )}
    </section>
  );
}