import React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen } from "lucide-react";
import CourseDetails from "@/components/courses/CourseDetails";

export default function CourseDetail() {
  const { courseCode } = useParams();
  const code = decodeURIComponent(courseCode || "");

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-background">
      <header className="border-b bg-background/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-5 py-4 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-primary flex items-center justify-center">
            <BookOpen className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-base font-semibold leading-tight">{code || "Course"}</h1>
            <p className="text-xs text-muted-foreground">Course details and schedule history</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link
              to="/courses"
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Course search
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
            >
              Degree audit
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-8 flex flex-col gap-6">
        <CourseDetails courseCode={code} />
      </main>
    </div>
  );
}