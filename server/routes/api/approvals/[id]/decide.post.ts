import { defineHandler } from "nitro";
import { createError, getRouterParam, readBody, setResponseStatus } from "nitro/h3";

import { db } from "../../../../utils/db";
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
  const user = currentUser(event);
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
  const request = db
    .prepare(
      `SELECT r.user_id AS userId, u.team_id AS teamId, r.leave_type AS leaveType, r.days,
        CAST(substr(r.start_date, 1, 4) AS INTEGER) AS year, r.status
       FROM leave_requests r JOIN users u ON u.id = r.user_id WHERE r.id = ?`,
    )
    .get(id) as PendingRequest | undefined;
  if (!request || request.teamId !== user.teamId || request.userId === user.id) {
    throw createError({ statusCode: 404, statusMessage: "Request not found" });
  }
  if (request.status !== "pending") {
    throw createError({ statusCode: 409, statusMessage: "This request has already been decided" });
  }

  if (action === "approve") {
    const remaining = remainingDays(request.userId, request.leaveType, request.year);
    if (remaining === null || request.days > remaining) {
      throw createError({ statusCode: 409, statusMessage: "Balance too low to approve" });
    }
    db.exec("BEGIN");
    db.prepare(
      "UPDATE balances SET used = used + ? WHERE user_id = ? AND leave_type = ? AND year = ?",
    ).run(request.days, request.userId, request.leaveType, request.year);
    db.prepare("UPDATE leave_requests SET status = 'approved' WHERE id = ?").run(id);
    db.exec("COMMIT");
  } else {
    db.prepare("UPDATE leave_requests SET status = 'declined', decision_reason = ? WHERE id = ?").run(
      reason,
      id,
    );
  }
  return { ok: true };
});
