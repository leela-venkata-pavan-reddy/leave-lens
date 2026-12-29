import { defineHandler } from "nitro";
import { createError, getQuery, setResponseStatus } from "nitro/h3";

import { query } from "../../utils/db";
import { currentUser } from "../../utils/session";

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export default defineHandler(async (event) => {
  const user = await currentUser(event);
  if (!user) {
    setResponseStatus(event, 401);
    return { error: "Not signed in" };
  }
  const { month } = getQuery<{ month?: string }>(event);
  if (!month || !MONTH_PATTERN.test(month)) {
    throw createError({ statusCode: 400, statusMessage: "Month must look like 2026-03" });
  }
  const first = `${month}-01`;
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const last = `${month}-${String(lastDay).padStart(2, "0")}`;

  return query(
    `SELECT r.id, u.name AS "memberName", t.name AS "teamName", r.leave_type AS "leaveType",
        r.start_date AS "startDate", r.end_date AS "endDate"
       FROM leave_requests r
       JOIN users u ON u.id = r.user_id
       JOIN teams t ON t.id = u.team_id
       WHERE r.status = 'approved' AND r.start_date <= $1 AND r.end_date >= $2
       ORDER BY r.start_date ASC, u.name ASC`,
    [last, first],
  );
});
