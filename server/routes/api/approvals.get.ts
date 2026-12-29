import { defineHandler } from "nitro";
import { createError, setResponseStatus } from "nitro/h3";

import { query } from "../../utils/db";
import { currentUser } from "../../utils/session";

export default defineHandler(async (event) => {
  const user = await currentUser(event);
  if (!user) {
    setResponseStatus(event, 401);
    return { error: "Not signed in" };
  }
  if (user.role !== "manager") {
    throw createError({ statusCode: 403, statusMessage: "Only managers can review leave requests" });
  }
  return query(
    `SELECT r.id, u.name AS "memberName", r.leave_type AS "leaveType", r.start_date AS "startDate",
        r.end_date AS "endDate", r.days, r.note, r.created_at AS "createdAt",
        (SELECT entitlement - used FROM balances b
           WHERE b.user_id = u.id AND b.leave_type = r.leave_type
             AND b.year = CAST(substr(r.start_date, 1, 4) AS INTEGER)) AS remaining
       FROM leave_requests r JOIN users u ON u.id = r.user_id
       WHERE u.team_id = $1 AND r.user_id != $2 AND r.status = 'pending'
       ORDER BY r.start_date ASC, r.id ASC`,
    [user.teamId, user.id],
  );
});
