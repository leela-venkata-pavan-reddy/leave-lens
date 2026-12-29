import { defineHandler } from "nitro";
import { readBody, setResponseStatus } from "nitro/h3";

import { query } from "../../../utils/db";
import { verifyPassword } from "../../../utils/password";
import { startSession, userById } from "../../../utils/session";

export default defineHandler(async (event) => {
  const body = await readBody<{ email?: unknown; password?: unknown }>(event);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  const rows = email
    ? await query<{ id: number; password_hash: string }>(
        "SELECT id, password_hash FROM users WHERE email = $1",
        [email],
      )
    : [];
  const row = rows[0];

  if (!row || !password || !verifyPassword(password, row.password_hash)) {
    setResponseStatus(event, 401);
    return { error: "Email or password is incorrect" };
  }

  await startSession(event, row.id);
  return userById(row.id);
});
