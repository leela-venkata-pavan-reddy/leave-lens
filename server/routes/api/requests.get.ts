import { defineHandler } from "nitro";
import { getQuery, setResponseStatus } from "nitro/h3";

import { query } from "../../utils/db";
import { currentUser } from "../../utils/session";

const STATUSES = ["pending", "approved", "declined", "cancelled"];

export default defineHandler(async (event) => {
  const user = await currentUser(event);
  if (!user) {
    setResponseStatus(event, 401);
    return { error: "Not signed in" };
  }
  const { status } = getQuery<{ status?: string }>(event);
  const filter = status && STATUSES.includes(status) ? status : null;
  return query(
    `SELECT id, leave_type AS "leaveType", start_date AS "startDate", end_date AS "endDate",
        days, note, status, decision_reason AS "decisionReason", created_at AS "createdAt"
       FROM leave_requests
       WHERE user_id = $1 AND ($2::text IS NULL OR status = $3)
       ORDER BY created_at DESC, id DESC`,
    [user.id, filter, filter],
  );
});
