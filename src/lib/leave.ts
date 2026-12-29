/** Shared leave types, status labels and the API helper used by the leave screens. */

export type LeaveType = "annual" | "sick" | "personal";
export type RequestStatus = "pending" | "approved" | "declined" | "cancelled";

export const LEAVE_LABELS: Record<LeaveType, string> = {
  annual: "Annual leave",
  sick: "Sick leave",
  personal: "Personal days",
};

export const LEAVE_COLORS: Record<LeaveType, string> = {
  annual: "#31439b",
  sick: "#8500df",
  personal: "#028c83",
};

export const STATUS_LABELS: Record<RequestStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  cancelled: "Cancelled",
};

export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function dayCount(days: number): string {
  return `${days} ${days === 1 ? "day" : "days"}`;
}

/** Calls the API and returns the JSON body. Throws with the server's message when refused. */
export async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json", ...init?.headers } : init?.headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message ?? data.statusMessage ?? data.error ?? "Something went wrong. Try again.");
  }
  return data as T;
}
