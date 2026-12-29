import { defineHandler } from "nitro";
import { createError, getRouterParam, setResponseStatus } from "nitro/h3";

import { db } from "../../../../utils/db";
import { currentUser } from "../../../../utils/session";

export default defineHandler((event) => {
  const user = currentUser(event);
  if (!user) {
    setResponseStatus(event, 401);
    return { error: "Not signed in" };
  }
  const id = Number(getRouterParam(event, "id"));
  const request = db
    .prepare("SELECT user_id AS userId, status FROM leave_requests WHERE id = ?")
    .get(id) as { userId: number; status: string } | undefined;
  if (!request || request.userId !== user.id) {
    throw createError({ statusCode: 404, statusMessage: "Request not found" });
  }
  if (request.status !== "pending") {
    throw createError({ statusCode: 409, statusMessage: "Only pending requests can be cancelled" });
  }
  db.prepare("UPDATE leave_requests SET status = 'cancelled' WHERE id = ?").run(id);
  return { ok: true };
});
