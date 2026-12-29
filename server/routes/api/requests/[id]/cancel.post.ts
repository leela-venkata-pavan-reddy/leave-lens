import { defineHandler } from "nitro";
import { createError, getRouterParam, setResponseStatus } from "nitro/h3";

import { query } from "../../../../utils/db";
import { currentUser } from "../../../../utils/session";

export default defineHandler(async (event) => {
  const user = await currentUser(event);
  if (!user) {
    setResponseStatus(event, 401);
    return { error: "Not signed in" };
  }
  const id = Number(getRouterParam(event, "id"));
  const [request] = await query<{ userId: number; status: string }>(
    'SELECT user_id AS "userId", status FROM leave_requests WHERE id = $1',
    [id],
  );
  if (!request || request.userId !== user.id) {
    throw createError({ statusCode: 404, statusMessage: "Request not found" });
  }
  if (request.status !== "pending") {
    throw createError({ statusCode: 409, statusMessage: "Only pending requests can be cancelled" });
  }
  await query("UPDATE leave_requests SET status = 'cancelled' WHERE id = $1", [id]);
  return { ok: true };
});
