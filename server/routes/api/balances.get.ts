import { defineHandler } from "nitro";
import { setResponseStatus } from "nitro/h3";

import { db } from "../../utils/db";
import { currentUser } from "../../utils/session";

export default defineHandler((event) => {
  const user = currentUser(event);
  if (!user) {
    setResponseStatus(event, 401);
    return { error: "Not signed in" };
  }
  const year = new Date().getFullYear();
  const rows = db
    .prepare(
      `SELECT leave_type AS leaveType, entitlement, used,
        MAX(entitlement - used, 0) AS remaining
       FROM balances WHERE user_id = ? AND year = ?
       ORDER BY CASE leave_type WHEN 'annual' THEN 1 WHEN 'sick' THEN 2 ELSE 3 END`,
    )
    .all(user.id, year);
  return { year, balances: rows };
});
