/** The signed-in member's leave requests, newest first, with a status filter and cancel for pending ones. */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/layout/Section";
import { RequestForm } from "@/components/RequestForm";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  apiRequest,
  dayCount,
  formatDate,
  LEAVE_LABELS,
  STATUS_LABELS,
  type RequestStatus,
} from "@/lib/leave";

interface LeaveRequest {
  id: number;
  leaveType: keyof typeof LEAVE_LABELS;
  startDate: string;
  endDate: string;
  days: number;
  note: string;
  status: RequestStatus;
  decisionReason: string;
}

const STATUS_STYLES: Record<RequestStatus, string> = {
  pending: "bg-[#eceff8] text-[#31439b] border-[#31439b]/30",
  approved: "bg-[#e6f4f3] text-[#028c83] border-[#028c83]/30",
  declined: "bg-[#fdeaea] text-[#ef3733] border-[#ef3733]/30",
  cancelled: "bg-[#f3f3f7] text-[#4a4a68] border-[#e7e7ef]",
};

const FILTERS: ("all" | RequestStatus)[] = ["all", "pending", "approved", "declined", "cancelled"];

const MyRequests = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"all" | RequestStatus>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<LeaveRequest | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["requests", filter],
    queryFn: () =>
      apiRequest<LeaveRequest[]>(filter === "all" ? "/api/requests" : `/api/requests?status=${filter}`),
  });

  const cancel = useMutation({
    mutationFn: (id: number) => apiRequest(`/api/requests/${id}/cancel`, { method: "POST" }),
    onSuccess: () => {
      setCancelTarget(null);
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ["requests"] });
    },
    onError: (err: Error) => {
      setCancelTarget(null);
      setActionError(err.message);
    },
  });

  return (
    <PageContainer>
      <PageHeader
        title="My requests"
        description="Track every leave request you have made and its status."
        actions={
          <Button onClick={() => setFormOpen(true)}>Request leave</Button>
        }
      />
      <Section title="Requests">
        <div className="mb-4 flex items-center gap-3">
          <Select value={filter} onValueChange={(value) => setFilter(value as "all" | RequestStatus)}>
            <SelectTrigger className="w-48" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FILTERS.map((status) => (
                <SelectItem key={status} value={status}>
                  {status === "all" ? "All statuses" : STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {actionError && (
          <p role="alert" className="mb-4 text-sm text-[#ef3733]">
            {actionError}
          </p>
        )}

        {isLoading ? (
          <LoadingState variant="list" count={4} />
        ) : isError ? (
          <ErrorState message="We could not load your requests." onRetry={() => refetch()} />
        ) : !data || data.length === 0 ? (
          <div className="flex flex-col items-center gap-4">
            <EmptyState
              title={filter === "all" ? "No leave requests yet" : `No ${STATUS_LABELS[filter].toLowerCase()} requests`}
              description="Requests you make will appear here with their status."
            />
            {filter === "all" && <Button onClick={() => setFormOpen(true)}>Request leave</Button>}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#e7e7ef] bg-white">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="font-medium">
                      {LEAVE_LABELS[request.leaveType]}
                      {request.note && <p className="text-xs text-[#4a4a68]">{request.note}</p>}
                    </TableCell>
                    <TableCell>
                      {formatDate(request.startDate)}
                      {request.endDate !== request.startDate && ` – ${formatDate(request.endDate)}`}
                    </TableCell>
                    <TableCell>{dayCount(request.days)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={STATUS_STYLES[request.status]}>
                        {STATUS_LABELS[request.status]}
                      </Badge>
                      {request.status === "declined" && request.decisionReason && (
                        <p className="mt-1 text-xs text-[#4a4a68]">{request.decisionReason}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {request.status === "pending" && (
                        <Button variant="outline" size="sm" onClick={() => setCancelTarget(request)}>
                          Cancel
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request leave</DialogTitle>
            <DialogDescription>Pick the leave type and dates. Your manager will review it.</DialogDescription>
          </DialogHeader>
          <RequestForm onSaved={() => setFormOpen(false)} onCancel={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>

      <AlertDialog open={cancelTarget !== null} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this request?</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelTarget && `${LEAVE_LABELS[cancelTarget.leaveType]}, ${formatDate(cancelTarget.startDate)}. Your balance will not change.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep request</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                if (cancelTarget) cancel.mutate(cancelTarget.id);
              }}
            >
              Cancel request
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
};

export default MyRequests;
