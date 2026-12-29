import { randomBytes } from "node:crypto";
import type { H3Event } from "nitro/h3";
import { deleteCookie, getCookie, setCookie } from "nitro/h3";

import { query } from "./db";

const COOKIE = "leavelens_session";
const WEEK_SECONDS = 60 * 60 * 24 * 7;

export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  role: "member" | "manager";
  teamId: number;
  teamName: string;
}

const USER_SQL = `SELECT u.id, u.name, u.email, u.role, t.id AS "teamId", t.name AS "teamName"
  FROM users u JOIN teams t ON t.id = u.team_id`;

export async function userById(id: number): Promise<CurrentUser | null> {
  const [row] = await query<CurrentUser>(`${USER_SQL} WHERE u.id = $1`, [id]);
  return row ?? null;
}

export async function startSession(event: H3Event, userId: number): Promise<void> {
  const token = randomBytes(32).toString("hex");
  await query("INSERT INTO sessions (token, user_id) VALUES ($1, $2)", [token, userId]);
  setCookie(event, COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: WEEK_SECONDS,
  });
}

export async function endSession(event: H3Event): Promise<void> {
  const token = getCookie(event, COOKIE);
  if (token) await query("DELETE FROM sessions WHERE token = $1", [token]);
  deleteCookie(event, COOKIE, { path: "/" });
}

export async function currentUser(event: H3Event): Promise<CurrentUser | null> {
  const token = getCookie(event, COOKIE);
  if (!token) return null;
  const [session] = await query<{ user_id: number }>(
    "SELECT user_id FROM sessions WHERE token = $1",
    [token],
  );
  return session ? userById(session.user_id) : null;
}
