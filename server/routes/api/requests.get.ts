import { defineHandler } from "nitro";
import { getQuery, setResponseStatus } from "nitro/h3";

import { db } from "../../utils/db";
import { currentUser } from "../../utils/session";

const STATUSES = ["pending", "approved", "declined", "cancelled"];

export default defineHandler((event) => {
  const user = currentUser(event);
  if (!user) {
    setResponseStatus(event, 401);
    return { error: "Not signed in" };
  }
  const { status } = getQuery<{ status?: string }>(event);
  const filter = status && STATUSES.includes(status) ? status : null;
  return db
    .prepare(
      `SELECT id, leave_type AS leaveType, start_date AS startDate, end_date AS endDate,
        days, note, status, decision_reason AS decisionReason, created_at AS createdAt
       FROM leave_requests
       WHERE user_id = ? AND (? IS NULL OR status = ?)
       ORDER BY created_at DESC, id DESC`,
    )
    .all(user.id, filter, filter);
});
