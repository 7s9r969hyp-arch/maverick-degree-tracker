import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { graduationTermOptions } from "@/lib/roadmap";

export default function RoadmapSettingsDialog({ open, onOpenChange, settings, onSaved }) {
  const [graduationTerm, setGraduationTerm] = useState("");
  const [maxCredits, setMaxCredits] = useState("15");
  const [includeSummer, setIncludeSummer] = useState(false);
  const [pacing, setPacing] = useState("even");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setGraduationTerm(settings?.graduation_term || "");
    setMaxCredits(String(settings?.max_credits_per_term || 15));
    setIncludeSummer(Boolean(settings?.include_summer));
    setPacing(settings?.pacing === "frontload" ? "frontload" : "even");
    setError("");
  }, [open, settings]);

  const save = async () => {
    if (!graduationTerm) {
      setError("Choose the term you plan to graduate in.");
      return;
    }
    setSaving(true);
    setError("");
    const payload = {
      graduation_term: graduationTerm,
      max_credits_per_term: Number(maxCredits) || 15,
      include_summer: includeSummer,
      pacing,
    };
    try {
      const saved = settings?.id
        ? await base44.entities.PlanSettings.update(settings.id, payload)
        : await base44.entities.PlanSettings.create(payload);
      onSaved(saved);
      onOpenChange(false);
    } catch (e) {
      setError("Could not save your plan settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Roadmap settings</DialogTitle>
          <DialogDescription>
            Your graduation target and course load shape the recommended plan.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-1">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="graduation-term">Proposed graduation term</Label>
            <Select value={graduationTerm} onValueChange={setGraduationTerm}>
              <SelectTrigger id="graduation-term">
                <SelectValue placeholder="Choose a term" />
              </SelectTrigger>
              <SelectContent>
                {graduationTermOptions().map((term) => (
                  <SelectItem key={term} value={term}>
                    {term}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="max-credits">Credits per term</Label>
            <Input
              id="max-credits"
              type="number"
              min="3"
              max="24"
              value={maxCredits}
              onChange={(e) => setMaxCredits(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pacing">Pacing</Label>
            <Select value={pacing} onValueChange={setPacing}>
              <SelectTrigger id="pacing">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="even">Spread evenly across terms</SelectItem>
                <SelectItem value="frontload">Pack early terms</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={includeSummer} onCheckedChange={(v) => setIncludeSummer(Boolean(v))} />
            Include summer terms
          </label>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save plan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}