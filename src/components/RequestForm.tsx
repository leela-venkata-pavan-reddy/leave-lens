/** Leave request form. Shows the server's refusal (balance, overlap, dates) under the form. */
import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest, LEAVE_LABELS, type LeaveType } from "@/lib/leave";

interface RequestFormProps {
  onSaved: () => void;
  onCancel: () => void;
}

export function RequestForm({ onSaved, onCancel }: RequestFormProps) {
  const queryClient = useQueryClient();
  const [leaveType, setLeaveType] = useState<LeaveType>("annual");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () =>
      apiRequest<{ id: number }>("/api/requests", {
        method: "POST",
        body: JSON.stringify({ leaveType, startDate, endDate, note }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      onSaved();
    },
    onError: (err: Error) => setError(err.message),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!startDate || !endDate) {
      setError("Choose a start and end date.");
      return;
    }
    if (endDate < startDate) {
      setError("End date must be on or after start date");
      return;
    }
    save.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="leave-type">Leave type</Label>
        <Select value={leaveType} onValueChange={(value) => setLeaveType(value as LeaveType)}>
          <SelectTrigger id="leave-type" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(LEAVE_LABELS) as LeaveType[]).map((type) => (
              <SelectItem key={type} value={type}>
                {LEAVE_LABELS[type]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="start-date">Start date</Label>
          <Input id="start-date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="end-date">End date</Label>
          <Input id="end-date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="note">Note (optional)</Label>
        <Textarea id="note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      </div>
      {error && (
        <p role="alert" className="text-sm text-[var(--action-danger,#ef3733)]">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Submitting…" : "Submit request"}
        </Button>
      </div>
    </form>
  );
}
