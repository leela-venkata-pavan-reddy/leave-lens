import { db } from "./db";

export const LEAVE_TYPES = ["annual", "sick", "personal"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Counts Monday-to-Friday days from start to end, both inclusive. */
export function workingDays(start: string, end: string): number {
  let count = 0;
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  for (; cursor <= last; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
  }
  return count;
}

/** Days still available for a leave type in a given year. */
export function remainingDays(userId: number, leaveType: LeaveType, year: number): number | null {
  const row = db
    .prepare("SELECT entitlement, used FROM balances WHERE user_id = ? AND leave_type = ? AND year = ?")
    .get(userId, leaveType, year) as { entitlement: number; used: number } | undefined;
  return row ? row.entitlement - row.used : null;
}

/** True when the member already has a pending or approved request covering any of these dates. */
export function overlapsExisting(userId: number, start: string, end: string): boolean {
  const row = db
    .prepare(
      `SELECT 1 FROM leave_requests
       WHERE user_id = ? AND status IN ('pending', 'approved')
         AND start_date <= ? AND end_date >= ?`,
    )
    .get(userId, end, start);
  return row !== undefined;
}
