import { query } from "./db";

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
export async function remainingDays(
  userId: number,
  leaveType: LeaveType,
  year: number,
): Promise<number | null> {
  const [row] = await query<{ entitlement: number; used: number }>(
    "SELECT entitlement, used FROM balances WHERE user_id = $1 AND leave_type = $2 AND year = $3",
    [userId, leaveType, year],
  );
  return row ? row.entitlement - row.used : null;
}

/** True when the member already has a pending or approved request covering any of these dates. */
export async function overlapsExisting(userId: number, start: string, end: string): Promise<boolean> {
  const rows = await query(
    `SELECT 1 FROM leave_requests
     WHERE user_id = $1 AND status IN ('pending', 'approved')
       AND start_date <= $2 AND end_date >= $3`,
    [userId, end, start],
  );
  return rows.length > 0;
}
