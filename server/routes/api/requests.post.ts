import { defineHandler } from "nitro";
import { createError, readBody, setResponseStatus } from "nitro/h3";

import { query } from "../../utils/db";
import {
  DATE_PATTERN,
  LEAVE_TYPES,
  overlapsExisting,
  remainingDays,
  workingDays,
  type LeaveType,
} from "../../utils/leave";
import { currentUser } from "../../utils/session";

interface RequestBody {
  leaveType?: string;
  startDate?: string;
  endDate?: string;
  note?: string;
}

export default defineHandler(async (event) => {
  const user = await currentUser(event);
  if (!user) {
    setResponseStatus(event, 401);
    return { error: "Not signed in" };
  }

  const body = await readBody<RequestBody>(event);
  const leaveType = body?.leaveType as LeaveType;
  const startDate = body?.startDate ?? "";
  const endDate = body?.endDate ?? "";
  const note = (body?.note ?? "").trim().slice(0, 500);

  if (!LEAVE_TYPES.includes(leaveType)) {
    throw createError({ statusCode: 400, statusMessage: "Choose a leave type" });
  }
  if (!DATE_PATTERN.test(startDate) || !DATE_PATTERN.test(endDate)) {
    throw createError({ statusCode: 400, statusMessage: "Choose a start and end date" });
  }
  if (endDate < startDate) {
    throw createError({ statusCode: 400, statusMessage: "End date must be on or after start date" });
  }

  const days = workingDays(startDate, endDate);
  if (days === 0) {
    throw createError({ statusCode: 400, statusMessage: "The dates contain no working days" });
  }

  const year = Number(startDate.slice(0, 4));
  const remaining = await remainingDays(user.id, leaveType, year);
  if (remaining === null || days > remaining) {
    throw createError({ statusCode: 400, statusMessage: "Not enough leave balance" });
  }

  if (await overlapsExisting(user.id, startDate, endDate)) {
    throw createError({ statusCode: 409, statusMessage: "These dates overlap an existing request" });
  }

  const [created] = await query<{ id: number }>(
    `INSERT INTO leave_requests (user_id, leave_type, start_date, end_date, days, note, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'pending') RETURNING id`,
    [user.id, leaveType, startDate, endDate, days, note],
  );
  setResponseStatus(event, 201);
  return { id: created.id };
});
