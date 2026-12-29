import { defineHandler } from "nitro";
import { createError, getRouterParam, readBody, setResponseStatus } from "nitro/h3";

import { pool, query, ready } from "../../../../utils/db";
import { remainingDays, type LeaveType } from "../../../../utils/leave";
import { currentUser } from "../../../../utils/session";

interface DecisionBody {
  action?: string;
  reason?: string;
}

interface PendingRequest {
  userId: number;
  teamId: number;
  leaveType: LeaveType;
  days: number;
  year: number;
  status: string;
}

export default defineHandler(async (event) => {
  const user = await currentUser(event);
  if (!user) {
    setResponseStatus(event, 401);
    return { error: "Not signed in" };
  }
  if (user.role !== "manager") {
    throw createError({ statusCode: 403, statusMessage: "Only managers can approve or decline requests" });
  }

  const body = await readBody<DecisionBody>(event);
  const action = body?.action;
  if (action !== "approve" && action !== "decline") {
    throw createError({ statusCode: 400, statusMessage: "Choose approve or decline" });
  }
  const reason = (body?.reason ?? "").trim().slice(0, 300);

  const id = Number(getRouterParam(event, "id"));
  const [request] = await query<PendingRequest>(
    `SELECT r.user_id AS "userId", u.team_id AS "teamId", r.leave_type AS "leaveType", r.days,
        CAST(substr(r.start_date, 1, 4) AS INTEGER) AS year, r.status
       FROM leave_requests r JOIN users u ON u.id = r.user_id WHERE r.id = $1`,
    [id],
  );
  if (!request || request.teamId !== user.teamId || request.userId === user.id) {
    throw createError({ statusCode: 404, statusMessage: "Request not found" });
  }
  if (request.status !== "pending") {
    throw createError({ statusCode: 409, statusMessage: "This request has already been decided" });
  }

  if (action === "approve") {
    const remaining = await remainingDays(request.userId, request.leaveType, request.year);
    if (remaining === null || request.days > remaining) {
      throw createError({ statusCode: 409, statusMessage: "Balance too low to approve" });
    }
    await ready;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "UPDATE balances SET used = used + $1 WHERE user_id = $2 AND leave_type = $3 AND year = $4",
        [request.days, request.userId, request.leaveType, request.year],
      );
      await client.query("UPDATE leave_requests SET status = 'approved' WHERE id = $1", [id]);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } else {
    await query(
      "UPDATE leave_requests SET status = 'declined', decision_reason = $1 WHERE id = $2",
      [reason, id],
    );
  }
  return { ok: true };
});
