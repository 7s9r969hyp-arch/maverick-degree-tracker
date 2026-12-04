import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";

const DATE_FIELDS = [
  { key: "early_registration", label: "Early registration begins" },
  { key: "priority_start", label: "Priority registration start" },
  { key: "priority_end", label: "Priority registration end" },
  { key: "regular_start", label: "Regular registration start" },
  { key: "regular_end", label: "Regular registration end" },
  { key: "open_registration", label: "Open to all students" },
  { key: "classes_start", label: "First day of classes" },
  { key: "add_drop_deadline", label: "Last day to add/drop" },
  { key: "grading_method_deadline", label: "Last day to change grading method" },
  { key: "withdraw_deadline", label: "Last day to withdraw" },
];

export default function TermEditDialog({ open, onOpenChange, term, onSaved }) {
  const { toast } = useToast();
  const [form, setForm] = useState(term);
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (open) setForm(term);
  }, [open, term]);

  if (!form) return null;

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const creditStarts = form.credit_level_starts || [];

  const setCreditStart = (index, patch) => {
    const next = creditStarts.map((c, i) => (i === index ? { ...c, ...patch } : c));
    set("credit_level_starts", next);
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = { ...form };
      delete payload.id;
      delete payload.created_date;
      delete payload.updated_date;
      delete payload.created_by_id;
      const updated = await base44.entities.TermCalendar.update(term.id, payload);
      onSaved(updated);
      toast({ title: "Term dates updated." });
      onOpenChange(false);
    } catch (e) {
      toast({ variant: "destructive", title: "Could not save term dates." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit term dates</DialogTitle>
          <DialogDescription>
            Update these when the official MNSU calendar changes.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="term_name">Term name</Label>
              <Input
                id="term_name"
                value={form.term_name || ""}
                onChange={(e) => set("term_name", e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="term_code">Term code</Label>
              <Input
                id="term_code"
                value={form.term_code || ""}
                onChange={(e) => set("term_code", e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {DATE_FIELDS.map((f) => (
              <div key={f.key} className="flex flex-col gap-1.5">
                <Label htmlFor={f.key}>{f.label}</Label>
                <Input
                  id={f.key}
                  type="date"
                  value={form[f.key] || ""}
                  onChange={(e) => set(f.key, e.target.value)}
                />
              </div>
            ))}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Registration opens by credits earned</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  set("credit_level_starts", [...creditStarts, { label: "", date: "" }])
                }
              >
                <Plus className="h-3.5 w-3.5 mr-1" /> Add
              </Button>
            </div>
            <div className="flex flex-col gap-2">
              {creditStarts.length === 0 && (
                <p className="text-xs text-muted-foreground">No credit-level dates added.</p>
              )}
              {creditStarts.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    value={c.label || ""}
                    placeholder="e.g. 60-89 credits"
                    onChange={(e) => setCreditStart(i, { label: e.target.value })}
                  />
                  <Input
                    type="date"
                    className="w-[170px]"
                    value={c.date || ""}
                    onChange={(e) => setCreditStart(i, { date: e.target.value })}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      set(
                        "credit_level_starts",
                        creditStarts.filter((_, idx) => idx !== i)
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="source_url">Official calendar link</Label>
            <Input
              id="source_url"
              value={form.source_url || ""}
              onChange={(e) => set("source_url", e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save dates"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}