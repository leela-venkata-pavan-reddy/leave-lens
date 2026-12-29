import { defineHandler } from "nitro";
import { setResponseStatus } from "nitro/h3";

import { query } from "../../utils/db";
import { currentUser } from "../../utils/session";

export default defineHandler(async (event) => {
  const user = await currentUser(event);
  if (!user) {
    setResponseStatus(event, 401);
    return { error: "Not signed in" };
  }
  const year = new Date().getFullYear();
  const rows = await query(
    `SELECT leave_type AS "leaveType", entitlement, used,
        GREATEST(entitlement - used, 0) AS remaining
       FROM balances WHERE user_id = $1 AND year = $2
       ORDER BY CASE leave_type WHEN 'annual' THEN 1 WHEN 'sick' THEN 2 ELSE 3 END`,
    [user.id, year],
  );
  return { year, balances: rows };
});
