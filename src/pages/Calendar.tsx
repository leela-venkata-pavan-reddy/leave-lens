/** Shared monthly calendar: every approved leave drawn as a coloured bar across its days. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/layout/Section";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest, formatDate, LEAVE_COLORS, LEAVE_LABELS, type LeaveType } from "@/lib/leave";

interface CalendarLeave {
  id: number;
  memberName: string;
  teamName: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function monthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

function dayKey(year: number, monthIndex: number, day: number): string {
  return `${monthKey(year, monthIndex)}-${String(day).padStart(2, "0")}`;
}

const Calendar = () => {
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), monthIndex: today.getMonth() });
  const [selected, setSelected] = useState<CalendarLeave | null>(null);

  const month = monthKey(cursor.year, cursor.monthIndex);
  const monthLabel = new Date(cursor.year, cursor.monthIndex, 1).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["calendar", month],
    queryFn: () => apiRequest<CalendarLeave[]>(`/api/calendar?month=${month}`),
  });

  const shift = (delta: number) =>
    setCursor((current) => {
      const next = new Date(current.year, current.monthIndex + delta, 1);
      return { year: next.getFullYear(), monthIndex: next.getMonth() };
    });

  const daysInMonth = new Date(cursor.year, cursor.monthIndex + 1, 0).getDate();
  const leadingBlanks = new Date(cursor.year, cursor.monthIndex, 1).getDay();
  const cells: (number | null)[] = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const leaves = data ?? [];

  return (
    <PageContainer>
      <PageHeader title="Team calendar" description="See who is on approved leave, and when." />
      <Section title={monthLabel}>
        <div className="mb-4 flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Previous month" onClick={() => shift(-1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="icon" aria-label="Next month" onClick={() => shift(1)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>

        {isLoading ? (
          <LoadingState variant="list" count={3} />
        ) : isError ? (
          <ErrorState message="We could not load the calendar." onRetry={() => refetch()} />
        ) : (
          <>
            {leaves.length === 0 && (
              <div className="mb-4">
                <EmptyState title="No leave this month" description="Approved leave for this month will appear here." />
              </div>
            )}
            <div className="overflow-x-auto rounded-xl border border-[#e7e7ef] bg-white">
              <div className="grid min-w-[640px] grid-cols-7">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="border-b border-[#e7e7ef] px-2 py-2 text-center text-xs font-medium text-[#4a4a68]">
                    {day}
                  </div>
                ))}
                {cells.map((day, index) => {
                  if (day === null) {
                    return <div key={`blank-${index}`} className="min-h-24 border-b border-r border-[#e7e7ef] bg-[#f7f8fb]" />;
                  }
                  const key = dayKey(cursor.year, cursor.monthIndex, day);
                  const dayLeaves = leaves.filter((leave) => leave.startDate <= key && leave.endDate >= key);
                  return (
                    <div key={key} className="flex min-h-24 flex-col gap-1 border-b border-r border-[#e7e7ef] p-1.5">
                      <span className="text-xs font-medium text-[#0e0e2c]">{day}</span>
                      {dayLeaves.map((leave) => (
                        <button
                          key={`${leave.id}-${key}`}
                          type="button"
                          onClick={() => setSelected(leave)}
                          className="truncate rounded-md px-1.5 py-0.5 text-left text-xs font-medium text-white"
                          style={{ backgroundColor: LEAVE_COLORS[leave.leaveType] }}
                        >
                          {leave.memberName}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </Section>

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.memberName}</DialogTitle>
            <DialogDescription>
              {selected &&
                `${LEAVE_LABELS[selected.leaveType]} · ${selected.teamName} team · ${formatDate(selected.startDate)}${
                  selected.endDate !== selected.startDate ? ` – ${formatDate(selected.endDate)}` : ""
                }`}
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
};

export default Calendar;
