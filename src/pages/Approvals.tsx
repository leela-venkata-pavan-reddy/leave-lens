/** Manager queue: pending requests from the manager's team, with Approve and Decline. */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/layout/Section";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useUser } from "@/lib/auth";
import { apiRequest, dayCount, formatDate, LEAVE_LABELS, type LeaveType } from "@/lib/leave";

interface PendingApproval {
  id: number;
  memberName: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  note: string;
  remaining: number | null;
}

const Approvals = () => {
  const user = useUser();
  const queryClient = useQueryClient();
  const [declineTarget, setDeclineTarget] = useState<PendingApproval | null>(null);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["approvals"],
    queryFn: () => apiRequest<PendingApproval[]>("/api/approvals"),
    enabled: user?.role === "manager",
  });

  const decide = useMutation({
    mutationFn: ({ id, action, reason }: { id: number; action: "approve" | "decline"; reason?: string }) =>
      apiRequest(`/api/approvals/${id}/decide`, {
        method: "POST",
        body: JSON.stringify({ action, reason }),
      }),
    onSuccess: () => {
      setDeclineTarget(null);
      setReason("");
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ["approvals"] });
    },
    onError: (err: Error) => {
      setDeclineTarget(null);
      setActionError(err.message);
    },
  });

  if (!user) return null;

  if (user.role !== "manager") {
    return (
      <PageContainer>
        <PageHeader title="Approvals" description="Only managers can review leave requests." />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader title="Approvals" description={`Pending leave requests from the ${user.teamName} team.`} />
      <Section title="Pending requests">
        {actionError && (
          <p role="alert" className="mb-4 text-sm text-[#ef3733]">
            {actionError}
          </p>
        )}
        {isLoading ? (
          <LoadingState variant="list" count={3} />
        ) : isError ? (
          <ErrorState message="We could not load the approval queue." onRetry={() => refetch()} />
        ) : !data || data.length === 0 ? (
          <EmptyState title="Nothing to review" description="New pending requests from your team will appear here." />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#e7e7ef] bg-white">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>Balance left</TableHead>
                  <TableHead className="text-right">Decision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">
                      {item.memberName}
                      {item.note && <p className="text-xs text-[#4a4a68]">{item.note}</p>}
                    </TableCell>
                    <TableCell>{LEAVE_LABELS[item.leaveType]}</TableCell>
                    <TableCell>
                      {formatDate(item.startDate)}
                      {item.endDate !== item.startDate && ` – ${formatDate(item.endDate)}`}
                    </TableCell>
                    <TableCell>{dayCount(item.days)}</TableCell>
                    <TableCell>{item.remaining === null ? "—" : dayCount(item.remaining)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          disabled={decide.isPending}
                          onClick={() => decide.mutate({ id: item.id, action: "approve" })}
                        >
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={decide.isPending}
                          onClick={() => {
                            setReason("");
                            setDeclineTarget(item);
                          }}
                        >
                          Decline
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>

      <Dialog open={declineTarget !== null} onOpenChange={(open) => !open && setDeclineTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decline request</DialogTitle>
            <DialogDescription>
              {declineTarget && `${declineTarget.memberName}, ${LEAVE_LABELS[declineTarget.leaveType]}. The member will see your reason.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="decline-reason">Reason (optional)</Label>
            <Textarea id="decline-reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeclineTarget(null)}>
              Back
            </Button>
            <Button
              disabled={decide.isPending}
              onClick={() => declineTarget && decide.mutate({ id: declineTarget.id, action: "decline", reason })}
            >
              Decline request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
};

export default Approvals;
