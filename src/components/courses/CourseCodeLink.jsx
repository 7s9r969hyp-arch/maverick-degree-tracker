import React from "react";
import { Link } from "react-router-dom";
import { courseLink } from "@/lib/courseLink";
import { parseRangeCode } from "@/lib/degreeUtils";

export default function CourseCodeLink({ code, className }) {
  if (!code) return null;
  if (parseRangeCode(code) !== null) {
    return <span className={className}>{code}</span>;
  }
  return (
    <Link
      to={courseLink(code)}
      title={`View ${code} details`}
      className={`${className || ""} hover:underline hover:text-primary transition-colors`}
    >
      {code}
    </Link>
  );
}