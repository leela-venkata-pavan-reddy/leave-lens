import { randomBytes } from "node:crypto";
import type { H3Event } from "nitro/h3";
import { deleteCookie, getCookie, setCookie } from "nitro/h3";

import { db } from "./db";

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

const USER_SQL = `SELECT u.id, u.name, u.email, u.role, t.id AS teamId, t.name AS teamName
  FROM users u JOIN teams t ON t.id = u.team_id`;

export function userById(id: number): CurrentUser | null {
  const row = db.prepare(`${USER_SQL} WHERE u.id = ?`).get(id) as CurrentUser | undefined;
  return row ?? null;
}

export function startSession(event: H3Event, userId: number): void {
  const token = randomBytes(32).toString("hex");
  db.prepare("INSERT INTO sessions (token, user_id) VALUES (?, ?)").run(token, userId);
  setCookie(event, COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: WEEK_SECONDS,
  });
}

export function endSession(event: H3Event): void {
  const token = getCookie(event, COOKIE);
  if (token) db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
  deleteCookie(event, COOKIE, { path: "/" });
}

export function currentUser(event: H3Event): CurrentUser | null {
  const token = getCookie(event, COOKIE);
  if (!token) return null;
  const session = db
    .prepare("SELECT user_id FROM sessions WHERE token = ?")
    .get(token) as { user_id: number } | undefined;
  return session ? userById(session.user_id) : null;
}
