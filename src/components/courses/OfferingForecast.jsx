import React from "react";
import { TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

function barTone(value) {
  if (value === null) return "bg-muted-foreground/30";
  if (value >= 75) return "bg-emerald-500";
  if (value >= 40) return "bg-amber-500";
  return "bg-rose-500";
}

function textTone(value) {
  if (value === null) return "text-muted-foreground";
  if (value >= 75) return "text-emerald-600";
  if (value >= 40) return "text-amber-600";
  return "text-rose-600";
}

export default function OfferingForecast({ forecast, termsChecked }) {
  if (!forecast || forecast.length === 0) return null;

  return (
    <section className="rounded-2xl border bg-card p-6 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <TrendingUp className="h-3.5 w-3.5" /> Likely next-year offerings
      </h2>
      <p className="mt-1 mb-4 text-xs text-muted-foreground">
        Estimated from {termsChecked} recent terms of published sections. Estimates only — confirm with the
        official schedule before you plan around them.
      </p>

      <div className="grid gap-3 sm:grid-cols-3">
        {forecast.map((item) => (
          <div key={item.label} className="rounded-xl border bg-background p-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold">{item.label}</span>
              <span className={cn("text-lg font-semibold tabular-nums", textTone(item.likelihood))}>
                {item.likelihood === null ? "—" : `${item.likelihood}%`}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full transition-all", barTone(item.likelihood))}
                style={{ width: `${item.likelihood || 0}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {item.checked === 0
                ? "No comparable terms yet"
                : `Ran in ${item.offered} of ${item.checked} recent ${item.season} term${
                    item.checked === 1 ? "" : "s"
                  }`}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}